#!/usr/bin/env bash
# Genera un APK release firmado, sin EAS ni cuenta de Expo.
# Requiere JDK y Android SDK (ver README / AGENTS.md).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
# El JDK del sistema (21) es solo JRE: no incluye javac. Gradle necesita JDK 17.
if [ -z "${JAVA_HOME:-}" ] || [ ! -x "$JAVA_HOME/bin/javac" ]; then
  export JAVA_HOME=/usr/lib/jvm/java-17-openjdk-amd64
fi
if [ ! -x "$JAVA_HOME/bin/javac" ]; then
  echo "Falta javac en JAVA_HOME=$JAVA_HOME (se necesita un JDK completo)." >&2
  exit 1
fi
export PATH="$JAVA_HOME/bin:$PATH"
# Evitar IPv6 errático y limitar la memoria: esta máquina tiene ~3 GB de RAM.
export GRADLE_OPTS="${GRADLE_OPTS:-} -Djava.net.preferIPv4Stack=true -Dorg.gradle.jvmargs=-Xmx1024m"
export CMAKE_BUILD_PARALLEL_LEVEL=1
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Android/Sdk}"
export PATH="$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools:$PATH"

KEYS_DIR="${KEYS_DIR:-$HOME/.android-keys}"
ENV_FILE="$KEYS_DIR/agenda-pet.env"

mkdir -p "$KEYS_DIR"
chmod 700 "$KEYS_DIR"

if [ ! -f "$ENV_FILE" ]; then
  KEYSTORE="$KEYS_DIR/agenda-pet-release.jks"
  STORE_PASS="$(openssl rand -base64 24 | tr -d '/+=')"
  KEY_ALIAS="agenda-pet"
  # PKCS12 ignora keypass distinto del storepass; usar la misma clave.
  KEY_PASS="$STORE_PASS"

  keytool -genkeypair -v -storetype PKCS12 \
    -keystore "$KEYSTORE" \
    -alias "$KEY_ALIAS" \
    -keyalg RSA -keysize 2048 -validity 10000 \
    -storepass "$STORE_PASS" -keypass "$KEY_PASS" \
    -dname "CN=Agenda PET, OU=ShipuApp, O=ShipuApp, L=Chile, C=CL" >/dev/null

  cat > "$ENV_FILE" <<EOF
KEYSTORE="$KEYSTORE"
STORE_PASS="$STORE_PASS"
KEY_ALIAS="$KEY_ALIAS"
KEY_PASS="$KEY_PASS"
EOF
  chmod 600 "$ENV_FILE"
  echo "Keystore creado: $KEYSTORE"
  echo "Contraseñas guardadas en $ENV_FILE (cópialas a un lugar seguro)."
fi

# shellcheck disable=SC1090
source "$ENV_FILE"

if [ ! -d "$ANDROID_HOME/platforms/android-37" ] && [ -d "$ANDROID_HOME/platforms/android-37.0" ]; then
  ln -s android-37.0 "$ANDROID_HOME/platforms/android-37"
fi
if [ ! -d "$ANDROID_HOME/platforms/android-37" ]; then
  echo "Falta el SDK platform android-37 en $ANDROID_HOME" >&2
  exit 1
fi
for tools in 36.0.0 37.0.0; do
  if [ ! -d "$ANDROID_HOME/build-tools/$tools" ]; then
    echo "Faltan build-tools $tools en $ANDROID_HOME" >&2
    exit 1
  fi
done

cd "$ROOT"
if [ "${1:-}" = "--clean" ] || [ "${CLEAN:-0}" = "1" ]; then
  echo "Limpiando android/ para regenerar proyecto nativo..."
  rm -rf android
fi
if [ ! -d android ]; then
  npx expo prebuild --platform android
else
  echo "Usando android/ existente (usa --clean o CLEAN=1 para regenerar iconos/config nativa)."
fi

VERSION="$(node -p "require('./app.json').expo.version")"
mkdir -p dist

cd android
./gradlew assembleRelease \
  --max-workers=1 --no-parallel \
  -PreactNativeArchitectures=arm64-v8a \
  -Pkotlin.daemon.jvmargs="-Xmx768m -XX:MaxMetaspaceSize=256m" \
  -Pandroid.enableMinifyInReleaseBuilds=false \
  -Pandroid.injected.signing.store.file="$KEYSTORE" \
  -Pandroid.injected.signing.store.password="$STORE_PASS" \
  -Pandroid.injected.signing.key.alias="$KEY_ALIAS" \
  -Pandroid.injected.signing.key.password="$KEY_PASS" \
  ${EXTRA_GRADLE_ARGS:-}

cd "$ROOT"
APK="android/app/build/outputs/apk/release/app-release.apk"
OUT="dist/agenda-pet-$VERSION.apk"
cp "$APK" "$OUT"
"$ANDROID_HOME/build-tools/37.0.0/apksigner" verify --print-certs "$OUT"
echo "APK listo: $OUT"

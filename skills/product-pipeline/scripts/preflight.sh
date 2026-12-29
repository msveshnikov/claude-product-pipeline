#!/usr/bin/env bash
# What this computer has and what is missing: bash preflight.sh [ssh name of the server]
# Changes nothing. For everything missing it prints the command that installs it.
case $(uname -s) in
    Darwin) os=mac ;;
    MINGW* | MSYS*) os=win ;;
    *) os=linux ;;
esac
missing=0
need() { # name, test, windows, mac, linux
    if eval "$2" >/dev/null 2>&1; then echo "ok       $1"; return; fi
    missing=1
    case $os in win) echo "MISSING  $1:  $3" ;; mac) echo "MISSING  $1:  $4" ;; *) echo "MISSING  $1:  $5" ;; esac
}
echo "== For the site and the server"
need git 'git --version' 'winget install -e --id Git.Git' 'xcode-select --install' 'sudo apt install git'
need bun 'bun --version' 'winget install -e --id Oven-sh.Bun' 'brew install oven-sh/bun/bun' 'see https://bun.sh (needs unzip)'
need gh 'gh --version' 'winget install -e --id GitHub.cli' 'brew install gh' 'sudo apt install gh'
need 'GitHub sign-in' 'gh auth status' 'gh auth login   (the owner does it, in their own terminal)' 'gh auth login   (the owner does it, in their own terminal)' 'gh auth login   (the owner does it, in their own terminal)'
need ssh 'command -v ssh && command -v scp' 'Settings, Optional features, OpenSSH client' '-' 'sudo apt install openssh-client'
need Chrome 'test -e "/c/Program Files/Google/Chrome/Application/chrome.exe" || test -e "/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" || test -d "/Applications/Google Chrome.app" || command -v google-chrome || command -v chromium' 'winget install -e --id Google.Chrome' 'brew install --cask google-chrome' 'install Google Chrome or Chromium'
echo "== For the promo video"
need ffmpeg 'ffmpeg -version' 'winget install -e --id Gyan.FFmpeg' 'brew install ffmpeg' 'sudo apt install ffmpeg'
echo "== To build the app here (or let GitHub build it: .github/workflows/android.yml)"
need 'JDK 17 or newer' 'keytool -help' 'winget install -e --id EclipseAdoptium.Temurin.17.JDK' 'brew install --cask temurin@17' 'sudo apt install openjdk-17-jdk'
need 'Android SDK' 'test -d "${ANDROID_HOME:-${ANDROID_SDK_ROOT:-/none}}" || test -d "$LOCALAPPDATA/Android/Sdk" || test -d "$HOME/Library/Android/sdk" || test -d "$HOME/Android/Sdk"' 'winget install -e --id Google.AndroidStudio   (open it once, the owner accepts the licences)' 'brew install --cask android-studio   (open it once, the owner accepts the licences)' 'install Android Studio, open it once'
case $os in
    win) echo "memory: $(powershell -NoProfile -Command '[math]::Round((Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory/1GB)') GB" ;;
    mac) echo "memory: $(($(sysctl -n hw.memsize) / 1073741824)) GB" ;;
    *) echo "memory: $(awk '/MemTotal/ {print int($2/1048576 + 0.5)}' /proc/meminfo) GB" ;;
esac
echo "        (under 12 GB: build the app on GitHub, or never together with an emulator)"
if [[ -n ${1:-} ]]; then
    echo "== Server $1"
    ssh -o BatchMode=yes -o ConnectTimeout=10 "$1" '. /etc/os-release; echo "ok       $PRETTY_NAME, $(uname -m), $(nproc) processors, $(awk "/MemTotal/ {print int(\$2/1024)}" /proc/meminfo) MB memory, $(df -h --output=avail / | tail -1 | tr -d " ") free"; if [ "$(id -u)" = 0 ] || sudo -n true 2>/dev/null; then echo "ok       administrator"; else echo "MISSING  sudo without a password"; fi; if command -v docker >/dev/null; then echo "note     docker is there already: $(docker ps --format "{{.Names}}" 2>/dev/null | tr "\n" " ")"; fi' || { missing=1; echo "MISSING  ssh $1 does not work without a password (03-server-and-deploy.md)"; }
fi
exit $missing

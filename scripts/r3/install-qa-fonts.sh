#!/usr/bin/env bash
set -eu

if ! fc-list ':lang=ko:charset=ac00' family | grep -F 'Noto Sans CJK' >/dev/null; then
  # Runner mirrorlists sometimes stall on the same package that another
  # Ubuntu mirror serves immediately. Let APT verify both signed indexes
  # and the package digest before installing the ordinary distro package.
  . /etc/os-release
  font_tmp=$(mktemp -d)
  trap 'rm -rf -- "$font_tmp"' EXIT
  installed=false
  for mirror in azure.archive.ubuntu.com archive.ubuntu.com; do
    attempt_dir="$font_tmp/$mirror"
    mkdir -p "$attempt_dir/lists/partial"
    printf 'deb [signed-by=/usr/share/keyrings/ubuntu-archive-keyring.gpg] http://%s/ubuntu %s main\n' "$mirror" "$VERSION_CODENAME" > "$attempt_dir/ubuntu.list"
    apt_options=(-o "Dir::Etc::sourcelist=$attempt_dir/ubuntu.list" -o "Dir::Etc::sourceparts=-"
      -o "Dir::State::lists=$attempt_dir/lists" -o Acquire::Languages=none
      -o Acquire::Retries=0 -o Acquire::http::Timeout=15)
    if (cd "$attempt_dir" && sudo timeout 70s apt-get "${apt_options[@]}" update -qq &&
        sudo timeout 70s apt-get "${apt_options[@]}" download fonts-noto-cjk); then
      sudo dpkg -i "$attempt_dir"/fonts-noto-cjk_*.deb
      fc-cache -f
      installed=true
      break
    fi
  done
  if [ "$installed" != true ]; then
    echo 'Could not download the signed Ubuntu fonts-noto-cjk package.' >&2
    exit 1
  fi
fi
fc-list ':lang=ko:charset=ac00' family | sort -u
fc-list ':lang=ko:charset=ac00' family | grep -F 'Noto Sans CJK' >/dev/null
fc-match 'sans-serif:lang=ko' --format '%{family} | %{file}\n'

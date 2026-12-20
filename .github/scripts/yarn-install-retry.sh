#!/usr/bin/env bash
# 复制自 dotos1/dotos-ops deploy/release-tools/yarn-install-retry.sh（2026-12-19）。
# dui 是公开仓库，GitHub 不允许公开仓库调用私有仓库（dotos-ops）里的动作，所以在这里放一份副本；改动时两边同步。
# yarn install 包装：仅当失败原因是 Yarn 缓存损坏时，清掉本实例的缓存后重试一次。
# 其它错误（网络、锁文件不一致、包不存在、编译失败等）直接按原退出码失败，不重试、不掩盖。
#
# 用法：yarn-install-retry.sh [yarn install 的参数...]
# 缓存目录取自 `yarn cache dir`（各 runner 实例已用 YARN_CACHE_FOLDER 隔离，只清自己的）。
# 设 YARN_INSTALL_RETRY_SELFTEST=1 时跑内置自检（不真装包）。
set -uo pipefail

# 缓存完整性类错误特征
CORRUPT_RE='integrity check failed|EINTEGRITY|Unexpected end of (data|file)|unexpected end of (file|stream)|incorrect header check|invalid (tar|gzip)|Invalid tar header|TAR_BAD_ARCHIVE|Z_DATA_ERROR|ENOENT: no such file or directory.*(npm-[^ ]*-[0-9a-f]{40}|yarn/v[0-9]+)|Extracting tar content of .* failed'

is_corrupt() { grep -Eqi "$CORRUPT_RE" "$1"; }

if [ "${YARN_INSTALL_RETRY_SELFTEST:-}" = 1 ]; then
  t=$(mktemp); trap 'rm -f "$t"' EXIT; bad=0
  while IFS= read -r s; do
    echo "$s" > "$t"; is_corrupt "$t" || { echo "应判损坏却没判中: $s"; bad=1; }
  done <<'EOT'
error Integrity check failed for "x" (computed a, wanted b)
npm ERR! code EINTEGRITY
error Extracting tar content of undefined failed, the file appears to be corrupt: "Unexpected end of data"
ENOENT: no such file or directory, open '/h/.cache/yarn/v6/npm-foo-1.0.0-0123456789012345678901234567890123456789-integrity/node_modules/foo/package.json'
EOT
  while IFS= read -r s; do
    echo "$s" > "$t"; is_corrupt "$t" && { echo "不应判损坏却判中: $s"; bad=1; }
  done <<'EOT'
error An unexpected error occurred: "getaddrinfo ENOTFOUND npm.pkg.github.com"
error Your lockfile needs to be updated, but yarn was run with `--frozen-lockfile`.
error Couldn't find package "x" on the "npm" registry.
error Command failed with exit code 1.
EOT
  [ $bad = 0 ] && echo "yarn-install-retry 自检通过"
  exit $bad
fi

log=$(mktemp); trap 'rm -f "$log"' EXIT
yarn install "$@" 2>&1 | tee "$log"
rc=${PIPESTATUS[0]}
[ "$rc" -eq 0 ] && exit 0

if is_corrupt "$log"; then
  dir=$(yarn cache dir 2>/dev/null | tail -1)
  # 防御：缓存目录必须是非根、非家目录的绝对路径，否则不清、直接失败
  case "$dir" in
    ''|/|"$HOME"|"$HOME"/) echo "::error::yarn cache dir 异常（'$dir'），不自动清理"; exit "$rc" ;;
    /*) ;;
    *) echo "::error::yarn cache dir 不是绝对路径（'$dir'），不自动清理"; exit "$rc" ;;
  esac
  echo "::warning::yarn install 失败且日志含缓存损坏特征，清理本实例缓存 $dir 后重试一次"
  yarn cache clean || rm -rf -- "$dir"
  exec yarn install "$@"
fi
exit "$rc"

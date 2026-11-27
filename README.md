# AGY Gemini 额度 · Orca 插件

在 Orca 底栏显示 CC Switch 记录的当前 `agy 在用` 账号的 **Gemini 5 小时**和**Gemini 每周**剩余额度。短行示例：`AGY 85% 3h 11m · 93% 6d 16h`。悬停可看周期和查询时间。

> **0.2.0 预览版需要配套的 CC Switch 导出补丁。** 原版 CC Switch 4.0.43 只在内存里保存这些结果，单独安装 Orca 插件不会出现数字。安装过 0.1.0 的用户如不希望读取窗口，应先停用旧版。

## 数据如何流动

1. CC Switch 按自己的正常逻辑查询额度。补丁只在已有查询返回后，把当前账号这两档的百分比、重置时间和查询时间原子写入 `~/.cc-switch/agy-current-quota-v1.json`（权限 `0600`）。文件不包含账号、邮箱、令牌或原始响应。CC Switch 发现切号、退出登录或当前账号查询失败时，会清掉旧快照。
2. Orca 插件每 30 秒只读这一份文件，点击底栏也只是重读文件。插件不启动或操作 CC Switch、不开窗口、不用辅助功能、不读取其他 CC Switch 文件，也不调用 `agy` 或网络。补丁没有增加查询或刷新计时器。
3. 没有可读的快照、快照超过 30 分钟、或额度窗口之后已经重置时，不把旧数值当成当前额度显示。没有查询结果前显示 `AGY —`。

## 安装预览版

**先准备导出端，再安装 Orca 插件。** 需要 macOS、Orca 1.4.280+，以及应用了本项目补丁的 CC Switch **v4.0.43**。目前读取端使用默认的 CC Switch 数据目录；使用自定义目录的安装暂不支持。

### 1. 构建带导出的 CC Switch

从本版本的 [GitHub Release](https://github.com/vvd-han/orca-agy-gemini-quota/releases/tag/v0.2.0-beta.1) 下载 `cc-switch-v4.0.43.patch`。取得 [CC Switch v4.0.43 源码](https://github.com/farion1231/cc-switch/tree/v4.0.43)（提交 `754fed72d428c66c1e6ed45f38601ac25ded90c6`），在 CC Switch 源码目录执行（按实际存放位置调整路径）：

```sh
git apply --check "$HOME/Downloads/cc-switch-v4.0.43.patch"
git apply "$HOME/Downloads/cc-switch-v4.0.43.patch"
```

按上游的[构建说明](https://github.com/farion1231/cc-switch/blob/v4.0.43/CONTRIBUTING.md#development-setup)构建和运行你自己的 CC Switch。未持有上游更新签名密钥时，可按该说明禁用自动更新产物的生成。本项目不自动替换官方版 CC Switch，也不提供以官方身份签名的安装包。以后更新 CC Switch 时请确认新版本是否还有导出功能。

### 2. 安装 Orca 插件读取端

从 [GitHub Releases](https://github.com/vvd-han/orca-agy-gemini-quota/releases) 下载本版本的 `orca-agy-gemini-quota-v*-macos.zip`，解压得到 `agy-gemini-quota` 文件夹。如果解压到「下载」目录：

```sh
orca plugin install "$HOME/Downloads/agy-gemini-quota" --environment local
```

核对 Orca 显示的权限并执行其 `--approve` 命令。读取端不需要 Xcode、Rust、Swift 或 npm；源码也可用 `make package` 打包。**插件不会打开或前置 CC Switch 的授权中心。** 快照随 CC Switch 已有的托盘、官方额度卡片或授权中心查询更新；如果 CC Switch 没有在查询，插件会保持空白或在旧快照过期后清空。

当前 Orca 的插件接口不支持把这一项放进左侧的原生额度区，也不接受彩色自定义图标。本插件保留 Orca 渲染的标准底栏项，不注入、不修改 Orca 本体。

## 开发与卸载

```sh
make test
make release
```

测试只用临时文件和模拟额度，不接触真实登录数据。ZIP 和 SHA-256 校验文件输出到 `dist/`；`bridge/` 下的补丁单独用于构建 CC Switch。插件可在 Orca 插件设置里移除，或执行 `orca plugin uninstall local.agy-gemini-quota --environment local`。

许可证：[MIT](LICENSE)。CC Switch 源码补丁附有[上游 MIT 许可声明](https://github.com/vvd-han/orca-agy-gemini-quota/blob/v0.2.0-beta.1/bridge/CC-Switch-LICENSE)。

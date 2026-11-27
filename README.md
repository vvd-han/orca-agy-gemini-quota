# AGY Gemini 额度 · Orca 插件

在 Orca 底栏显示 CC Switch 当前 `agy 在用` 账户的 **Gemini 5 小时**和**Gemini 每周**剩余额度。短行沿用 Codex 的阅读顺序：先短周期，后长周期；每段先显示剩余百分比，再显示 CC Switch 提供的重置倒计时。例如：`AGY 85% 3h 11m · 93% 6d 16h`。悬停可看周期全名。图标和位置使用 Orca 的原生插件区，不修改 Codex 或 Orca 本体。

## 数据和行为

- 只读 CC Switch「授权中心」里 Antigravity 的 `agy 在用` 账户，不读取其他账号的额度，也不显示 Claude/GPT、邮箱或令牌。
- CC Switch 4.0.43 没有可供外部读取的本地额度文件；插件通过 macOS 辅助功能读取该页**已经显示**的数据，不向 Google 发请求，不接触 CC Switch 的登录文件，也不代替 CC Switch 刷新或切换账户。
- 每 30 秒重读一次；点击底栏立即重读。要更新上游额度，仍在 CC Switch 点击该账户的刷新。未提供倒计时时只显示百分比。页面不可读、当前行无额度或应用退出时显示 `AGY —`，悬停提示原因，不保留上一个账户的值。

## 下载并安装

适用于 **macOS 13.4+**（Apple Silicon 和 Intel）及 **Orca 1.4.280+**。已验证 CC Switch **4.0.43** 的授权中心；其它版的页面结构未验证。

1. 从 [GitHub Releases](https://github.com/vvd-han/orca-agy-gemini-quota/releases/latest) 下载 `orca-agy-gemini-quota-v*-macos-universal.zip` 并解压。不要选 GitHub 自动生成的 `Source code (zip)`，其中没有预编译读取器。
2. 把解压得到的整个 `agy-gemini-quota` 文件夹交给 Orca 安装。若文件夹在「下载」中：

   ```sh
   orca plugin install "$HOME/Downloads/agy-gemini-quota" --environment local
   ```

3. Orca 会显示本机 worker 的权限和确认命令。确认你信任这个插件后，用它给出的 `--approve` 指纹重新执行。Release 包不需要 Xcode、Swift 或 npm。
4. 在 CC Switch 打开 **授权中心 → Antigravity**，保留窗口后切回 Orca。若底栏提示辅助功能未授权，在 macOS **系统设置 → 隐私与安全性 → 辅助功能**允许 Orca，再点底栏重试。关闭到托盘或切离授权中心后如果页面不可读，重新打开即可恢复。

Release 同时提供 `.sha256` 文件。在下载目录执行 `shasum -a 256 -c <校验文件名>` 可校验 ZIP。预编译读取器使用临时签名，未经过 Apple 公证。

卸载：在 Orca 的插件设置里移除「AGY Gemini 额度」，或执行 `orca plugin uninstall local.agy-gemini-quota --environment local`。

## 从源码构建

需要 macOS 的 Xcode Command Line Tools。此项目没有 npm 依赖。

```sh
make test
make package
orca plugin install ./dist/agy-gemini-quota --environment local
```

`make release` 构建双架构 ZIP 和 SHA-256 校验文件，输出到 `dist/`。`bin/read-cc-switch` 是本机编译的读取器，不提交到 Git；直接运行它时，输出只包含读取状态和两档 Gemini 额度。

许可证：[MIT](LICENSE)。

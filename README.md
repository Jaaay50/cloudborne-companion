# Cloudborne Companion

Cloudborne Companion 是面向 macOS 和 Windows 的跨平台桌宠客户端。它提供透明置顶桌宠窗口、独立设置窗口、系统托盘、五个可切换角色，以及登录、双重验证、余额与用量状态的完整 Mock 演示流程。

本仓库是公开可见的协作代码库，但不是开源项目。代码与角色素材的使用边界见 [LICENSE-NOTICE.md](LICENSE-NOTICE.md)。

## 当前边界

- 桌面端使用 Tauri 2、Vite、TypeScript 和 Rust。
- 默认后端是本地 `MockBackend`，不会连接任何 Cloudborne 服务。
- 生产 API 适配器、服务器配置、线上安装器、发布清单和部署信息不在本仓库中。
- 仓库不接受 API Key、Token、密码、Cookie、私钥或生产 `.env` 文件。
- 五个角色源图及运行时透明 PNG 均纳入本仓库，授权说明见 [ASSET_LICENSES.md](ASSET_LICENSES.md)。

## 功能

- 透明、置顶、可拖动的桌宠窗口
- 独立设置窗口与系统托盘
- 单实例启动和 `--character=<id>` 角色切换
- GPT、Claude、Gemini、DeepSeek、Grok 五个主题角色
- `idle`、`refreshing`、`happy`、`low_balance`、`offline`、`sleeping` 状态
- 本地尺寸、置顶、声音与低余额阈值设置
- Mock 登录、Mock 双重验证、余额刷新和登出流程

## Mock 账户

应用不会发送登录信息。任意格式有效的邮箱和非空密码都可以完成 Mock 登录。

- 普通流程：`dev@example.com` + 任意非空密码
- 双重验证流程：以 `2fa@` 开头的邮箱，例如 `2fa@example.com`
- Mock 验证码：任意 6 位数字

## 本地开发

要求 Node.js、npm 和 Rust 工具链。

```bash
npm ci
npm run build
cargo test --manifest-path src-tauri/Cargo.toml
cargo check --manifest-path src-tauri/Cargo.toml
npm run tauri dev
```

仅查看前端：

```bash
npm run dev
# 设置页：http://localhost:1420/?view=settings
# 桌宠页：http://localhost:1420/?view=pet
```

## 素材检查

```bash
npm run assets:verify
```

`assets:process` 会从角色设定图重新生成运行时透明 PNG，可能覆盖当前运行时素材；只在确认需要重新处理素材时使用。

## 交给智能体协作

```text
请先阅读 README.md、docs/ARCHITECTURE.md 和 docs/CONTRIBUTING.md，确认只在本仓库开发 Cloudborne Companion 桌宠客户端。先做只读审计或 dry-run，列出准确写入路径和备份路径；不要读取或写入服务器、生产 API、凭据或私有适配器。完成修改后运行项目检查并报告实际结果；涉及权限、发布或敏感文件时先停下等待确认。
```

## 协作方式

- `main` 只接受 Pull Request。
- 功能分支使用 `feat/...`、`fix/...` 或 `docs/...`。
- PR 必须通过前端构建、Rust 测试与检查、素材验证、敏感信息扫描和差异检查。
- 安全问题请按 [.github/SECURITY.md](.github/SECURITY.md) 私下报告，不要公开披露凭据或服务信息。

更完整的协作规则见 [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md)，架构边界见 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)。

Cloudborne 与 OpenAI、Anthropic、Google、xAI 或 DeepSeek 不存在隶属、授权或背书关系；相关名称仅用于区分视觉主题。

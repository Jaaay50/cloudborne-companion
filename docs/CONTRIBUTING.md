# 贡献指南

## 开发流程

1. 从最新 `main` 创建 `feat/...`、`fix/...` 或 `docs/...` 分支。
2. 只修改桌宠客户端、Mock、角色素材或公开文档。
3. 本地完成构建、测试、素材验证和敏感信息扫描。
4. 创建 Pull Request，说明目的、行为变化、验证结果和素材影响。
5. 等待 CODEOWNERS 审核与 CI 通过后合并。

## 禁止提交

- API Key、Token、密码、Cookie、私钥或真实 `.env`
- 服务器 IP、内部域名、生产 API 路径或发布下载地址
- Docker、Nginx、systemd、数据库或中转站配置
- 未确认权利来源的图片、字体、音频或第三方代码
- DMG、EXE、压缩包和其他构建产物

如果功能需要真实 Cloudborne 数据，请只修改 `CompanionBackend` 能力契约或 Mock 行为；生产适配器由私有项目维护。

## 提交前检查

```bash
npm ci
npm run build
npm run assets:verify
npm run security:scan
cargo test --manifest-path src-tauri/Cargo.toml
cargo check --manifest-path src-tauri/Cargo.toml
git diff --check
```

角色素材变化必须同步更新 `ASSET_LICENSES.md`，并说明源图、运行时文件、作者和授权范围。

# Cloudborne 余额助手：五角色运行资产规范

## 1. 已锁定形象

| 主题 | 形象 | 源设定图 | 运行图 |
|---|---|---|---|
| GPT | 白发紫瞳龙娘 | `src/assets/characters/gpt/reference/character-sheet.png` | `src/assets/characters/gpt/idle.png` |
| Claude | 珊瑚橙水母娘 | `src/assets/characters/claude/reference/character-sheet.png` | `src/assets/characters/claude/idle.png` |
| Gemini | 深蓝紫猫娘 | `src/assets/characters/gemini/reference/character-sheet.png` | `src/assets/characters/gemini/idle.png` |
| DeepSeek | 蓝白鲸娘 | `src/assets/characters/deepseek/reference/character-sheet.png` | `src/assets/characters/deepseek/idle.png` |
| Grok | 黑羽乌鸦娘 | `src/assets/characters/grok/reference/character-sheet.png` | `src/assets/characters/grok/idle.png` |

这五张设定图是当前本地原型的最终视觉来源。不得调用生成模型重绘、
补全、换装或修正图中的 Logo/品牌细节。四张新图按用户确认原样使用；
DeepSeek 新鲸娘取代旧项目中的小鲸鱼图。

## 2. 提取与透明化

- 每张三视图只提取左侧正面角色，不带入侧面或背面人物。
- 使用离线脚本识别从画布边缘连通的近白纸张背景，不能把画面中所有
  白色像素直接设为透明。
- 必须保护白色头发、裙装、袖翼、高光和饰品；去底后不得出现身体空洞、
  断肢、缺失裙摆或黑白毛边。
- 不进行生成式补全或 AI 放大。输出画布为 1024×1024 只是统一布局；
  有效人物像素不超过原图正面角色的可用分辨率。
- 每次修改规则后都要重新检查浅色、深色和棋盘格背景。

处理命令：

```bash
python3 scripts/process-character-assets.py
python3 scripts/verify-character-assets.py
```

## 3. 运行资产合同

- 格式：PNG-24，`1024×1024`，RGBA，sRGB，真实透明背景。
- 每个主题只有一张 `idle.png`；设置页缩略图和桌宠窗口复用同一资源。
- 不拉伸人物比例，保留头顶、角、耳、翅膀、尾巴、袖翼和裙摆边距。
- 五张图可见人物统一高度约 910 px，顶部约 y=70，脚底约 y=979。
- 人物居中置于透明方形画布，脚底基线一致；切换主题时不得明显跳动。
- 运行时桌宠约 238×238 px，设置预览约 300×300 px；在这两个尺寸下，
  脸部、物种剪影和主要品牌识别细节仍需可辨。
- 图片内不新增文字、金额、余额或状态标签。

## 4. 状态表现

五个主题共享以下状态，不制作额外状态图：

| 状态 | 表现层 |
|---|---|
| `idle` | 角色轻微呼吸动画与余额气泡 |
| `refreshing` | 左右搜索动画、状态点和刷新文案 |
| `happy` | 单次弹跳和成功文案 |
| `low_balance` | 琥珀色状态点和低余额台词 |
| `offline` | 去饱和/透明滤镜和连接错误文案 |
| `sleeping` | 更慢的呼吸动画和休眠台词 |

所有金额、台词、状态点、气泡和交互控件均由 UI 层绘制，不能写入角色图。

## 5. 代码与视觉验收

- `src/characters.ts` 中五个角色的 `image` 都是必填字段。
- 角色卡片、设置预览和桌宠窗口必须渲染真实 PNG，不得保留 CSS 人物回退。
- 结构检查确认五张图存在、均为 1024×1024 RGBA、Alpha 同时包含透明和
  不透明区域、人物不接触画布边缘、基线和可见高度在规定范围内。
- 人工视觉检查确认没有残余三视图、纸张背景、独立线屑、白边、误删衣物、
  裁切或切换跳动。
- 低余额、刷新、成功、离线和休眠动画不得改变图片本身。

## 6. 授权与品牌边界

根据 2026-08-25 Cloudborne Companion 任务中的用户确认，五张设定图及其
`idle.png` 衍生切图统一标记为 Cloudborne 自有生成、可公开分发：

```text
usage: public-distribution
release_eligible: true
```

该状态只记录 Cloudborne 对当前五个自有生成文件的公开展示和 DMG/EXE
分发许可，不代表与相关模型品牌存在官方合作、授权或背书关系。旧
DeepSeek 小鲸鱼仓库的 MIT 许可不覆盖当前 DeepSeek 鲸娘，也不覆盖其余
四张图。

Cloudborne 不得宣称与 OpenAI、Anthropic、Google、xAI 或 DeepSeek 存在官方
合作、授权或背书关系。

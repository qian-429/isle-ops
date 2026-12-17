# 孤岛行动 · ISLE OPS

一个用 **HTML + CSS + JavaScript + Three.js** 写成的浏览器第一人称战术竞技（Battle Royale）Demo。  
空降、搜刮、交火、活到最后——不需要下载，不需要安装，打开浏览器就能玩。

## 在线游玩

https://qian-429.github.io/isle-ops/

> 建议使用桌面端 Chrome / Edge，搭配鼠标键盘。游戏使用 Pointer Lock，第一次点击“开始空降”后鼠标会被锁定在画面中，按 `Esc` 可暂停。

## 操作

| 按键 | 功能 |
| --- | --- |
| `W A S D` | 移动 |
| 鼠标 | 视角 |
| 左键 | 射击 |
| 右键 | 瞄准 |
| `Shift` | 冲刺 |
| `Space` | 跳跃 |
| `C` | 蹲下 |
| `R` | 换弹 |
| `E` | 拾取附近物资 |
| `1` / `2` / `3` | 切换突击步枪 / 手枪 / 霰弹枪 |
| `H` | 使用医疗包 |
| `Esc` | 暂停 / 释放鼠标 |

## 玩法

- 开局从 6 个出生点中随机空降。
- 岛上分布着 6 栋房屋、塔楼、道路、木箱、树木和岩石，提供掩体与视线遮挡。
- 搜刮发光物资箱：突击步枪（AR-47）、霰弹枪（S12）、弹药、医疗包、防弹衣。
- 弹药箱靠近后会自动拾取；武器、医疗包和防弹衣需要按 `E` 拾取。
- 15 个 AI 敌人会巡逻、追击、射击，近身时也会挥击；在安全区外会向中心回撤。
- 安全区会分 4 个阶段缩小；在安全区外会持续掉血。
- 淘汰全部敌人即可获胜；生命值归零则被淘汰。
- 支持鼠标灵敏度调节、暂停、重新开始、结算统计（排名 / 击杀 / 命中率 / 存活时间）。

## 技术栈

- **Three.js r128**：本地内置于 `vendor/three.min.js`，运行时不依赖 CDN。
- **原生 JavaScript**：无框架、无打包步骤。
- **原生 CSS**：HUD、开始/暂停/结算界面、响应式布局。
- **PCFSoftShadowMap**：太阳光动态阴影，阴影相机跟随玩家。
- **Web Audio API**：射击、命中、换弹、受伤、拾取音效均由代码实时合成。
- **Canvas 2D**：顶部罗盘与小地图。
- **GitHub Pages**：纯静态托管。

## 目录

```text
index.html
css/style.css
js/game.js
vendor/three.min.js
assets/
  favicon.png
  apple-touch-icon.png
  og-cover.png
```

## 本地运行

```powershell
python -m http.server 8080
```

然后打开 http://localhost:8080/ 。

如果要调试（跳过鼠标锁定），可以访问：

```text
http://localhost:8080/?debug=1
```

## 说明与边界

- 这是单机 Demo，没有联机对战；敌人为 AI 模拟。
- 没有实现 PUBG 的完整载具、复杂弹道、配件系统或大地图，只保留了“空降—搜刮—缩圈—交火—最后生还”的核心循环。
- 模型全部用 Three.js 基础几何体程序化搭建，没有使用第三方美术资源。
- 游戏使用 Pointer Lock，不支持触屏操作；移动端建议只作为展示浏览。
- 所有音效由 Web Audio API 合成，没有外部音频文件。
- 这是个人学习/演示项目，不代表任何商业游戏。

## License

MIT

# 汐间 · Tideglass

**[进入望潮湾](https://0221lele.github.io/tideglass/)**　·　[清晨的上弦月](https://0221lele.github.io/tideglass/#t=365&p=0.25&s=3)　·　[满月高潮](https://0221lele.github.io/tideglass/#t=1248&p=0.5&s=2)　·　[午夜流星](https://0221lele.github.io/tideglass/#t=17&p=0.81&s=12.5)

[![薄暮中的望潮湾，暖色月光映在水面上，右岸灯塔亮起。下方潮汐曲线显示 18:42 正在涨潮。](assets/dusk.png)](https://0221lele.github.io/tideglass/)

**18:42，满月，潮位 2.89 米。** 先看帆船右侧露出水面的礁石。点一下左下角的「下次高潮」，到 20:48 再看看。把月亮拖成半圆，观察潮汐曲线又发生了什么变化。

Tideglass is a playable pixel-art coast. Drag the moon, scrub the tide chart, listen to a procedural soundscape and take home a postcard. All graphics and sounds are generated in the browser.

## 在海边做什么

- **拨动时间**　拖动曲线，或点播放让海湾走过一天。1× 每秒经过 10 分钟，12× 下只要 12 秒就能看完一天。
- **改变月相**　左右拖动天空中的月亮，或点击时钟下的月相按钮，选择八种月相之一。
- **听潮**　打开扬声器。两组错开的浪声、退水时细碎的沙砾声和偶尔响起的和音共同构成声景。默认静音。
- **收集印章**　打开观测手册，寻找四个特定时刻。进度保存在本浏览器的本地存储中。
- **寄一张明信片**　点相机导出 PNG，或复制链接分享当前时刻、月相和动画进度。不同屏幕会自动重新构图。

| 键盘 | 功能 |
| --- | --- |
| 空格 | 播放或暂停，按钮聚焦时激活该按钮 |
| ← / → | 前后调整 10 分钟，按住 Shift 改为一小时 |
| 月亮聚焦时 ← / → | 切换月相 |
| M / P | 开关声音 / 制作明信片 |
| Esc | 关闭当前面板 |

## 模拟的是哪一片海

望潮湾是一座虚构的半日潮港湾。**没有接入实测数据，请勿用于出海、赶海或导航。** 月亮始终留在画面中充当控制器。它的高度、尺寸和日月相对位置都服务于构图。

潮位是三个余弦分量之和，平均水位为 2 米。分潮的振幅和延迟按这片虚构海湾设定。计算方法参考 [NOAA 对谐波分潮的说明](https://tidesandcurrents.noaa.gov/about_harmonic_constituents)。

| 分潮 | 周期 | 振幅 |
| --- | --- | --- |
| M₂ 太阴主要半日分潮 | 约 12.42 小时 | 1.13 m |
| S₂ 太阳主要半日分潮 | 12 小时 | 0.53 m |
| S₁ 太阳全日分潮 | 24 小时 | 0.12 m |

图上每个空心点代表一个极值。程序先用解析导数判断涨落，再用二分法求出转潮时刻，显示到分钟。月相取模拟日正午的值，跨过午夜后按 [NASA 给出的平均朔望月](https://eclipse.gsfc.nasa.gov/phase/phasecat.html)推进，保持潮位和变化率连续。界面上的大潮、中潮和小潮是根据日月相位划分的演示区间。了解真实海洋中的差异，可读 [NOAA 的大潮与小潮介绍](https://oceanservice.noaa.gov/facts/springtide.html)和 [NASA 月相指南](https://science.nasa.gov/moon/moon-phases/)。

## 本地运行

下载仓库后，直接在现代浏览器中打开 `index.html`。页面没有第三方运行依赖，不要求账号、密钥或构建工具。系统开启「减少动态效果」时，环境动画默认静止，仍可手动拨动时间或播放。

如果安装了 Node.js 20 或更新版本，可以运行下列命令测试模型，或打包出便于离线携带的单文件网页。

```sh
node --test tests/model.test.cjs
node tools/pack.cjs
```

| 文件 | 实现 |
| --- | --- |
| [scene.js](src/scene.js) | Canvas 逐像素绘制。按时间插值天空与海岸调色板，分层缓存山脊、云和灯塔，逐帧更新水纹与反光 |
| [model.js](src/model.js) | 月相、潮位、解析导数与转潮时刻 |
| [sound.js](src/sound.js) | Web Audio 合成器、双声道滤波噪声与包络 |
| [app.js](src/app.js) | 指针和键盘交互、时间轴、手绘数字、观测印章与 PNG 导出 |

分享链接中的 `t` 是从午夜起经过的分钟数，`p` 是月相周期中已走过的比例，`s` 是动画的秒数。例如 [这张明信片](https://0221lele.github.io/tideglass/#t=1122&p=0.5&s=2) 会从满月傍晚开始。

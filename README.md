# EastMoney Proxy (Personal Research Demo)

> 一键跑起来，把东方财富的公开数据转成前端可直接 fetch 的 JSON，绕开浏览器 CORS。**仅限个人研究/教学演示用途。**

## 快速开始（本机）
```bash
# 1) 解压本项目，进入目录
npm install
npm start
# 输出:
# EastMoney proxy running on http://localhost:3000
```

测试接口（示例股票 002484）：
```bash
curl "http://localhost:3000/api/daily?symbol=002484"
curl "http://localhost:3000/api/intraday?symbol=002484"
curl "http://localhost:3000/api/funds?symbol=002484"
```

## Docker 运行
```bash
docker build -t stock-proxy .
docker run --rm -p 3000:3000 stock-proxy
```

或使用 docker-compose：
```bash
docker compose up --build
```

## 与前端对接（示例）
```js
const API = {
  async fetchDaily(symbol) {
    const r = await fetch(`/api/daily?symbol=${symbol}`);
    return r.json();
  },
  async fetchIntraday(symbol) {
    const r = await fetch(`/api/intraday?symbol=${symbol}`);
    return r.json();
  },
  async fetchFunds(symbol) {
    const r = await fetch(`/api/funds?symbol=${symbol}`);
    const arr = await r.json ? await r.json() : r;
    return arr.map(x => ({ activeBuy: x.activeBuy, activeSell: x.activeSell }));
  },
};
```

## 常见问题
- **端口被占用**：设置环境变量 PORT 改端口，例如 `PORT=4000 npm start`。
- **请求失败/500**：可能是目标接口变动/频率限制，稍后再试；或查看控制台报错定位。

## 免责声明
本项目仅用于技术研究/教学演示，不构成投资建议；请遵守目标网站条款，控制请求频率。

// server.js
const express = require('express');
const axios = require('axios');
const cors = require('cors');

const app = express();
app.use(cors());

/** 将 6xxxxx 视为沪市(1)，其余视为深市(0) */
function toSecid(code) {
  const c = String(code).trim();
  const market = c.startsWith('6') ? 1 : 0; // 简易判断：6=沪，0/2/3=深
  return `${market}.${c}`;
}

/** 公共请求头（模拟浏览器） */
const headers = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36',
  Referer: 'https://quote.eastmoney.com/',
  Accept: '*/*',
};

/** —— 日线K线 —— */
app.get('/api/daily', async (req, res) => {
  const code = (req.query.symbol || '002484').trim();
  const secid = toSecid(code);
  try {
    const { data } = await axios.get(
      'https://push2his.eastmoney.com/api/qt/stock/kline/get',
      {
        headers,
        params: {
          secid,
          klt: 101, // 日线：101；周线：102；月线：103
          fqt: 1,   // 复权方式：1前复权，2后复权，0不复权
          beg: '20000101',
          end: '20500101',
          fields1: 'f1,f2,f3,f4,f5,f6,f7,f8,f9,f10,f11,f12,f13',
          fields2: 'f51,f52,f53,f54,f55,f56,f57,f58,f59,f60,f61',
        },
        timeout: 15000,
      }
    );

    const klines = data?.data?.klines || [];
    const out = klines.map((row) => {
      // 常见格式：日期,开,收,高,低,成交量,成交额,振幅,涨跌额,涨跌幅,换手率
      const [date, open, close, high, low, vol] = row.split(',');
      return {
        date,
        open: +open,
        high: +high,
        low: +low,
        close: +close,
        volume: +vol,
      };
    });
    res.json(out);
  } catch (e) {
    console.error(e?.response?.data || e.message);
    res.status(500).json({ error: 'daily fetch failed', detail: e.message });
  }
});

/** —— 分时（含均价线） —— */
app.get('/api/intraday', async (req, res) => {
  const code = (req.query.symbol || '002484').trim();
  const secid = toSecid(code);
  try {
    const { data } = await axios.get(
      'https://push2.eastmoney.com/api/qt/stock/trends2/get',
      {
        headers,
        params: {
          secid,
          ndays: 1, // 当日
          fields1: 'f1,f2,f3,f4,f5,f6,f7,f8,f9,f10,f11,f12,f13',
          fields2: 'f51,f52,f53,f54,f55,f56,f57,f58', // 时间,价,均价,量,额...
        },
        timeout: 15000,
      }
    );
    const trends = data?.data?.trends || [];
    const out = trends.map((row) => {
      const [time, price, avg, vol] = row.split(',');
      return {
        time,                 // 如 "09:35"
        price: +price,
        avgPrice: +avg,
        volume: vol ? +vol : null,
      };
    });
    res.json(out);
  } catch (e) {
    console.error(e?.response?.data || e.message);
    res.status(500).json({ error: 'intraday fetch failed', detail: e.message });
  }
});

/** —— 资金流（日级净流入等） —— */
app.get('/api/funds', async (req, res) => {
  const code = (req.query.symbol || '002484').trim();
  const secid = toSecid(code);
  try {
    const { data } = await axios.get(
      'https://push2his.eastmoney.com/api/qt/stock/fflow/daykline/get',
      {
        headers,
        params: {
          secid,
          klt: 101,
          lmt: 0,
          // f51..f65 常见包含：日期、主力/大小单净流入（及占比）。不同时间可能有细微变化
          fields1: 'f1,f2,f3,f7',
          fields2:
            'f51,f52,f53,f54,f55,f56,f57,f58,f59,f60,f61,f62,f63,f64,f65',
        },
        timeout: 15000,
      }
    );
    const rows = data?.data?.klines || [];
    // 仅返回最近若干条，并提供一个“近似”的主动买/卖（用净流入拆分近似）
    const lastN = rows.slice(-30).map((row) => {
      const parts = row.split(',');
      const date = parts[0];
      const mainNet = +parts[1] || 0;      // 主力净流入（元）
      const smallNet = +parts[2] || 0;
      const midNet = +parts[3] || 0;
      const largeNet = +parts[4] || 0;
      const superNet = +parts[5] || 0;
      const net = mainNet + smallNet + midNet + largeNet + superNet;

      // ⚠️ 东财公开接口给的是“净流入”，没有直接给“主动买入总额/主动卖出总额”；
      // 这里给一个保守近似：把净额拆成 buy / sell 的正负部分，主要用于你前端的演示图形。
      const activeBuy = net > 0 ? net : 0;
      const activeSell = net < 0 ? Math.abs(net) : 0;

      return {
        date,
        activeBuy,
        activeSell,
        net,
        breakdown: { mainNet, smallNet, midNet, largeNet, superNet },
      };
    });
    res.json(lastN);
  } catch (e) {
    console.error(e?.response?.data || e.message);
    res.status(500).json({ error: 'funds fetch failed', detail: e.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () =>
  console.log(`EastMoney proxy running on http://localhost:${PORT}`)
);

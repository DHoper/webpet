// 台詞庫：依情境分組。每組有自己的挑法、優先值，台詞可以限定動物或時段。
// mode：bag＝洗牌輪一輪（每句都講過才重來）、seq＝照順序輪、random＝照權重隨機（避開最近講過的）
// pri：優先值，數字大的可以打斷正在講的話；小的排隊等，過了 ttl 毫秒還沒輪到就不講了
// keep：記住輪到哪（存進存檔），換分頁、重開也不會一直講同一句
// 一句可以是字串，或 { t, who, h, w }：who＝cat／dog／bird／baby／動物 id，h＝[開始, 結束) 幾點，w＝權重
// {name}＝牠的名字
(() => {
  const TOPICS = {
    water: { pri: 60, ms: 4200, ttl: 60000, mode: 'bag', keep: true, lines: [
      '喝水時間！', '喝口水吧～', '杯子裡還有水嗎？', '補一點水再繼續', '休息一下，喝杯水', '好一陣子沒喝水了喔', '我陪你喝一口',
      { t: '早上先來杯水', h: [5, 11] }, { t: '下午了，記得喝水', h: [13, 18] }, { t: '睡前喝一小口就好', h: [22, 5] },
      { t: '喵～該喝水了', who: 'cat' }, { t: '我剛喝完，換你', who: 'cat' },
      { t: '汪！喝水！', who: 'dog' }, { t: '一起喝水！', who: 'dog' },
      { t: '啾啾，喝水', who: 'bird' }, { t: '咕咕，水在那邊', who: 'hen' },
    ] },
    stand: { pri: 60, ms: 4200, ttl: 60000, mode: 'bag', keep: true, lines: [
      '起來動一動～', '坐好久了，伸個懶腰', '站起來走兩步吧', '肩膀轉一轉', '眼睛離開螢幕一下', '跟我一起伸展！', '起來倒杯水，順便走走',
      { t: '學我伸懶腰～', who: 'cat' }, { t: '起來走走嘛！', who: 'dog' }, { t: '腰挺直～', who: 'giraffe' },
      { t: '很晚了，起來動一下就去睡吧', h: [23, 5] },
    ] },
    focusEnd: { pri: 70, ms: 4200, ttl: 60000, mode: 'bag', keep: true, lines: [
      '專心結束！休息一下', '做得好，休息時間', '辛苦了，去喝口水吧', '告一段落了！', { t: '喵，可以摸我了', who: 'cat' }, { t: '汪！陪我玩！', who: 'dog' },
    ] },
    breakEnd: { pri: 70, ms: 4200, ttl: 60000, mode: 'bag', keep: true, lines: [
      '休息結束，再來一輪？', '回來囉～', '準備好就開始吧', '我在旁邊陪你', { t: '我會乖乖待著', who: 'dog' },
    ] },
    bite: { pri: 90, ms: 3200, mode: 'bag', keep: true, group: 'bite', lines: [
      '有魚上鉤了！', '浮標在動！', '快收竿！', '魚咬餌了！', '拉！快拉！', '有東西在拉線',
      { t: '魚！是魚！', who: 'cat' }, { t: '喵！浮標沉下去了', who: 'cat' }, { t: '汪汪！上鉤了！', who: 'dog' }, { t: '啾！有魚！', who: 'bird' },
    ] },
    bigbite: { pri: 92, ms: 3400, mode: 'bag', keep: true, group: 'bite', lines: [
      '好大一條！快！', '大魚！別讓牠跑了', '線拉得好緊！', '這條很大喔！', { t: '大魚……我的', who: 'cat' },
    ] },
    biteNag: { pri: 88, ms: 3000, mode: 'seq', group: 'bite', lines: ['魚還在等你喔', '再不收要跑掉了', '快去收竿！'] },
    biteLost: { pri: 30, ms: 2200, ttl: 6000, mode: 'random', lines: ['跑掉了…', '可惜～', '下次一定釣到', { t: '魚…', who: 'cat' }] },
  };

  const BIRD = new Set(['cockatiel', 'hen']);
  function fits(x, c) {
    if (typeof x === 'string') return true;
    if (x.who) {
      const w = x.who;
      const ok = w === c.id || (w === 'cat' && c.spec?.cat) || (w === 'dog' && c.spec?.dog) || (w === 'bird' && BIRD.has(c.id)) || (w === 'baby' && c.baby);
      if (!ok) return false;
    }
    if (x.h) { const [a, b] = x.h, h = c.hour; if (a < b ? h < a || h >= b : h < a && h >= b) return false; }
    return true;
  }
  const text = (x, c) => (typeof x === 'string' ? x : x.t).replace('{name}', c.name || '');
  // 限定動物的台詞比一般的常出現一點（有特色）
  const weight = (x) => (typeof x === 'string' ? 1 : x.w ?? (x.who ? 1.6 : 1));

  // 挑一句：mem 是記憶（{ [topic]: { bag, i, recent } }），會被更新
  function choose(topic, c, mem) {
    const T = TOPICS[topic];
    if (!T) return '';
    const idx = T.lines.map((_, i) => i).filter((i) => fits(T.lines[i], c));
    if (!idx.length) return '';
    const m = (mem[topic] ||= {});
    let pick;
    if (T.mode === 'seq') {
      m.i = ((m.i ?? -1) + 1) % idx.length; pick = idx[m.i];
    } else if (T.mode === 'bag') {
      m.bag = (m.bag || []).filter((i) => idx.includes(i));
      if (!m.bag.length) {
        m.bag = [...idx].sort(() => Math.random() - 0.5);
        if (m.bag.length > 1 && m.bag[m.bag.length - 1] === m.last) m.bag.unshift(m.bag.pop());   // 新的一輪第一句不要跟上一句一樣
      }
      pick = m.bag.pop();
    } else {
      const recent = m.recent || [], pool = idx.filter((i) => !recent.includes(i));
      const from = pool.length ? pool : idx, tot = from.reduce((a, i) => a + weight(T.lines[i]), 0);
      let r = Math.random() * tot; pick = from[from.length - 1];
      for (const i of from) { r -= weight(T.lines[i]); if (r <= 0) { pick = i; break; } }
      m.recent = [...recent, pick].slice(-Math.min(3, idx.length - 1));
    }
    m.last = pick;
    return text(T.lines[pick], c);
  }
  globalThis.WEBPET_TALK = { TOPICS, choose };
})();

import React, { useState, useEffect, useRef } from 'react';
import { BookOpen, ChevronLeft, CheckCircle2, XCircle, PlayCircle, Network, Sun, Moon, AlertTriangle, ClipboardList, Send, Download, X } from 'lucide-react';

function shuffleOptions(q) {
  if (q.type !== 'mc' && q.type !== 'topo') return q;
  const idx = q.options.map((_,i)=>i);
  for(let i=idx.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[idx[i],idx[j]]=[idx[j],idx[i]];}
  return {...q, options:idx.map(i=>q.options[i]), correct:idx.indexOf(q.correct)};
}

// Balance option lengths so the correct answer isn't always the longest
function balanceOptionLengths(q) {
  if (q.type !== 'mc' || !q.options || q.options.length < 2) return q;
  const opts = [...q.options];
  const correct = q.correct;
  const correctLen = opts[correct].length;
  const maxWrongLen = Math.max(...opts.map((o,i) => i===correct ? 0 : o.length));
  const minWrongLen = Math.min(...opts.map((o,i) => i===correct ? Infinity : o.length));

  // Build a pool of phrases extracted from all wrong answers
  const phrasePool = opts
    .filter((_, i) => i !== correct)
    .flatMap(o => o.split(/(?:[,–\-]|ו|או|אך)/).map(s => s.trim()).filter(s => s.length >= 5 && s.length <= 40));

  const newOpts = opts.map((opt, i) => {
    if (i === correct) return opt;
    const targetMin = Math.floor(correctLen * 0.82);
    if (opt.length >= targetMin) return opt;
    let padded = opt;
    for (const phrase of phrasePool) {
      if (padded.length >= targetMin) break;
      if (!padded.includes(phrase)) {
        padded += ' – ' + phrase;
      }
    }
    // trim if too long
    if (padded.length > correctLen * 1.25) padded = padded.substring(0, correctLen + 10);
    return padded;
  });

  // For even IDs: make the longest wrong answer slightly longer than correct (so correct isn't always longest)
  if (q.id % 2 === 0) {
    let bestWrongIdx = -1, bestWrongLen = -1;
    newOpts.forEach((o, i) => {
      if (i !== correct && o.length > bestWrongLen) { bestWrongLen = o.length; bestWrongIdx = i; }
    });
    if (bestWrongIdx >= 0 && newOpts[bestWrongIdx].length <= correctLen) {
      const target = Math.floor(correctLen * 1.15);
      const extra = phrasePool.find(p => !newOpts[bestWrongIdx].includes(p) && p.length >= 4);
      if (extra) {
        let extended = newOpts[bestWrongIdx] + ' – ' + extra;
        if (extended.length > target) extended = extended.substring(0, target);
        newOpts[bestWrongIdx] = extended;
      }
    }
  }

  return {...q, options: newOpts};
}

const T = {
  dark:  { bg:'bg-slate-950', card:'bg-slate-900', card2:'bg-slate-800', border:'border-slate-700', text:'text-white', text2:'text-slate-300', text3:'text-slate-500', input:'bg-slate-800 text-white border-slate-700', btn:'bg-slate-800 border-slate-700', code:'bg-slate-950 border-slate-700', accentBtn:'bg-indigo-600 hover:bg-indigo-500' },
  light: { bg:'bg-slate-100', card:'bg-white',     card2:'bg-slate-50',  border:'border-slate-200', text:'text-slate-900', text2:'text-slate-700', text3:'text-slate-400', input:'bg-white text-slate-900 border-slate-300',     btn:'bg-white border-slate-200',     code:'bg-slate-900 border-slate-700',   accentBtn:'bg-indigo-600 hover:bg-indigo-700' }
};

function checkCLI(raw, accepted) {
  const norm = s => s.trim().replace(/\s+/g,' ').toLowerCase();
  return accepted.some(variant => {
    if (norm(raw) === norm(variant)) return true;
    const iL = raw.trim().split('\n').map(l=>l.trim().toLowerCase()).filter(Boolean);
    const vL = variant.trim().split('\n').map(l=>l.trim().toLowerCase()).filter(Boolean);
    if (iL.length !== vL.length) return false;
    return iL.every((il,i)=>{
      if(il===vL[i]) return true;
      const iw=il.split(' '), vw=vL[i].split(' ');
      if(iw.length!==vw.length) return false;
      return iw.every((w,j)=>vw[j].startsWith(w)&&w.length>=Math.min(3,vw[j].length));
    });
  });
}

const mkS = t => ({ bg:t==='dark'?'#0f172a':'#f1f5f9', fill:t==='dark'?'#1e293b':'#e2e8f0', lbl:t==='dark'?'#94a3b8':'#64748b' });

const TopoSVG = {
  simple_lan: ({theme='light'}) => { const {bg,fill,lbl}=mkS(theme); return (
    <svg viewBox="0 0 520 225" className="w-full rounded-2xl p-3" style={{maxHeight:200,background:bg}}>
      <ellipse cx="52" cy="46" rx="40" ry="23" fill="none" stroke="#4ade80" strokeWidth="1.5" strokeDasharray="4,2"/>
      <text x="52" y="50" textAnchor="middle" fill="#4ade80" fontSize="10" fontFamily="monospace">Internet</text>
      <rect x="145" y="26" width="75" height="44" rx="7" fill={fill} stroke="#60a5fa" strokeWidth="1.5"/>
      <text x="182" y="46" textAnchor="middle" fill="#60a5fa" fontSize="11" fontFamily="monospace" fontWeight="bold">R1</text>
      <text x="182" y="62" textAnchor="middle" fill="#4ade80" fontSize="8" fontFamily="monospace">192.168.1.1</text>
      <line x1="92" y1="48" x2="145" y2="48" stroke="#4ade80" strokeWidth="1.5"/>
      <rect x="268" y="26" width="65" height="38" rx="7" fill={fill} stroke="#a78bfa" strokeWidth="1.5"/>
      <text x="300" y="50" textAnchor="middle" fill="#a78bfa" fontSize="10" fontFamily="monospace">SW1</text>
      <line x1="220" y1="48" x2="268" y2="48" stroke="#60a5fa" strokeWidth="1.5"/>
      <rect x="390" y="26" width="75" height="38" rx="6" fill={fill} stroke="#fbbf24" strokeWidth="1.5"/>
      <text x="427" y="44" textAnchor="middle" fill="#fbbf24" fontSize="9" fontFamily="monospace">Server</text>
      <text x="427" y="57" textAnchor="middle" fill={lbl} fontSize="7" fontFamily="monospace">192.168.1.100</text>
      <line x1="333" y1="48" x2="390" y2="48" stroke="#a78bfa" strokeWidth="1.5"/>
      {[{x:175,ip:'.10'},{x:275,ip:'.11'},{x:375,ip:'.12'}].map((p,i)=>(
        <g key={i}><rect x={p.x-30} y={140} width="60" height="32" rx="5" fill={fill} stroke="#f9a8d4" strokeWidth="1.5"/>
          <text x={p.x} y={158} textAnchor="middle" fill="#f9a8d4" fontSize="9" fontFamily="monospace">PC{i+1}</text>
          <text x={p.x} y={168} textAnchor="middle" fill={lbl} fontSize="7" fontFamily="monospace">192.168.1{p.ip}</text>
          <line x1="300" y1="64" x2={p.x} y2="140" stroke="#a78bfa" strokeWidth="1.2"/></g>))}
    </svg>);},
  vlan_topo: ({theme='light'}) => { const {bg,fill,lbl}=mkS(theme); return (
    <svg viewBox="0 0 520 258" className="w-full rounded-2xl p-3" style={{maxHeight:232,background:bg}}>
      <rect x="218" y="5" width="75" height="40" rx="7" fill={fill} stroke="#60a5fa" strokeWidth="2"/>
      <text x="255" y="29" textAnchor="middle" fill="#60a5fa" fontSize="11" fontFamily="monospace">R1</text>
      <line x1="255" y1="45" x2="255" y2="84" stroke="#fbbf24" strokeWidth="2.5" strokeDasharray="5,2"/>
      <text x="268" y="68" fill="#fbbf24" fontSize="8" fontFamily="monospace">Trunk 802.1Q</text>
      <rect x="218" y="84" width="75" height="38" rx="7" fill={fill} stroke="#a78bfa" strokeWidth="2"/>
      <text x="255" y="108" textAnchor="middle" fill="#a78bfa" fontSize="11" fontFamily="monospace">SW1</text>
      {[{x:75,l:'PC-A',v:'VLAN 10',ip:'192.168.10.10',c:'#4ade80'},{x:175,l:'PC-B',v:'VLAN 10',ip:'192.168.10.11',c:'#4ade80'},{x:315,l:'PC-C',v:'VLAN 20',ip:'192.168.20.10',c:'#f9a8d4'},{x:415,l:'PC-D',v:'VLAN 20',ip:'192.168.20.11',c:'#f9a8d4'}].map((p,i)=>(
        <g key={i}><line x1={i<2?236:274} y1="122" x2={p.x} y2="172" stroke={p.c} strokeWidth="1.3"/>
          <rect x={p.x-40} y={172} width="80" height="45" rx="5" fill={fill} stroke={p.c} strokeWidth="1.5"/>
          <text x={p.x} y={189} textAnchor="middle" fill={p.c} fontSize="9" fontFamily="monospace">{p.l}</text>
          <text x={p.x} y={202} textAnchor="middle" fill={lbl} fontSize="7" fontFamily="monospace">{p.v}</text>
          <text x={p.x} y={212} textAnchor="middle" fill={lbl} fontSize="7" fontFamily="monospace">{p.ip}</text></g>))}
      <rect x="12" y="242" width="10" height="8" fill="#4ade80"/><text x="27" y="250" fill={lbl} fontSize="8" fontFamily="monospace">VLAN 10 – IT (192.168.10.0/24)</text>
      <rect x="270" y="242" width="10" height="8" fill="#f9a8d4"/><text x="285" y="250" fill={lbl} fontSize="8" fontFamily="monospace">VLAN 20 – Admin (192.168.20.0/24)</text>
    </svg>);},
  two_routers: ({theme='light'}) => { const {bg,fill,lbl}=mkS(theme); return (
    <svg viewBox="0 0 560 215" className="w-full rounded-2xl p-3" style={{maxHeight:200,background:bg}}>
      <rect x="18" y="72" width="115" height="58" rx="8" fill={fill} stroke="#60a5fa" strokeWidth="2"/>
      <text x="75" y="96" textAnchor="middle" fill="#60a5fa" fontSize="12" fontFamily="monospace" fontWeight="bold">R1</text>
      <text x="75" y="110" textAnchor="middle" fill="#4ade80" fontSize="8" fontFamily="monospace">LAN: 192.168.1.1</text>
      <text x="75" y="122" textAnchor="middle" fill="#fbbf24" fontSize="8" fontFamily="monospace">WAN: 10.0.0.1/30</text>
      <rect x="432" y="72" width="115" height="58" rx="8" fill={fill} stroke="#60a5fa" strokeWidth="2"/>
      <text x="489" y="96" textAnchor="middle" fill="#60a5fa" fontSize="12" fontFamily="monospace" fontWeight="bold">R2</text>
      <text x="489" y="110" textAnchor="middle" fill="#4ade80" fontSize="8" fontFamily="monospace">LAN: 192.168.2.1</text>
      <text x="489" y="122" textAnchor="middle" fill="#fbbf24" fontSize="8" fontFamily="monospace">WAN: 10.0.0.2/30</text>
      <line x1="133" y1="101" x2="432" y2="101" stroke="#fbbf24" strokeWidth="2"/>
      <text x="282" y="92" textAnchor="middle" fill="#fbbf24" fontSize="9" fontFamily="monospace">WAN 10.0.0.0/30</text>
      <rect x="14" y="18" width="90" height="26" rx="5" fill={fill} stroke="#a78bfa" strokeWidth="1.5"/>
      <text x="59" y="35" textAnchor="middle" fill="#a78bfa" fontSize="8" fontFamily="monospace">SW-L</text>
      <line x1="75" y1="44" x2="75" y2="72" stroke="#a78bfa" strokeWidth="1.5"/>
      <rect x="456" y="18" width="90" height="26" rx="5" fill={fill} stroke="#a78bfa" strokeWidth="1.5"/>
      <text x="501" y="35" textAnchor="middle" fill="#a78bfa" fontSize="8" fontFamily="monospace">SW-R</text>
      <line x1="489" y1="44" x2="489" y2="72" stroke="#a78bfa" strokeWidth="1.5"/>
      {[{x:8,n:'PC1',ip:'192.168.1.10'},{x:74,n:'PC2',ip:'192.168.1.20'}].map((p,i)=>(
        <g key={i}><rect x={p.x} y={162} width="62" height="34" rx="5" fill={fill} stroke="#4ade80" strokeWidth="1.3"/>
          <text x={p.x+31} y={177} textAnchor="middle" fill="#4ade80" fontSize="9" fontFamily="monospace">{p.n}</text>
          <text x={p.x+31} y={188} textAnchor="middle" fill={lbl} fontSize="7" fontFamily="monospace">{p.ip}</text>
          <line x1={p.x+31} y1="162" x2="61" y2="130" stroke="#4ade80" strokeWidth="1"/></g>))}
      {[{x:444,n:'PC3',ip:'192.168.2.10'},{x:494,n:'PC4',ip:'192.168.2.20'}].map((p,i)=>(
        <g key={i}><rect x={p.x} y={162} width="62" height="34" rx="5" fill={fill} stroke="#f9a8d4" strokeWidth="1.3"/>
          <text x={p.x+31} y={177} textAnchor="middle" fill="#f9a8d4" fontSize="9" fontFamily="monospace">{p.n}</text>
          <text x={p.x+31} y={188} textAnchor="middle" fill={lbl} fontSize="7" fontFamily="monospace">{p.ip}</text>
          <line x1={p.x+31} y1="162" x2="489" y2="130" stroke="#f9a8d4" strokeWidth="1"/></g>))}
    </svg>);},
  roas: ({theme='light'}) => { const {bg,fill,lbl}=mkS(theme); return (
    <svg viewBox="0 0 520 228" className="w-full rounded-2xl p-3" style={{maxHeight:210,background:bg}}>
      <rect x="210" y="5" width="100" height="58" rx="8" fill={fill} stroke="#60a5fa" strokeWidth="2"/>
      <text x="260" y="26" textAnchor="middle" fill="#60a5fa" fontSize="11" fontFamily="monospace">R1</text>
      <text x="260" y="40" textAnchor="middle" fill={lbl} fontSize="8" fontFamily="monospace">G0/0.10 → 192.168.10.1</text>
      <text x="260" y="52" textAnchor="middle" fill={lbl} fontSize="8" fontFamily="monospace">G0/0.20 → 192.168.20.1</text>
      <line x1="260" y1="63" x2="260" y2="100" stroke="#fbbf24" strokeWidth="3"/>
      <text x="275" y="86" fill="#fbbf24" fontSize="9" fontFamily="monospace">Trunk 802.1Q</text>
      <rect x="215" y="100" width="90" height="38" rx="7" fill={fill} stroke="#a78bfa" strokeWidth="2"/>
      <text x="260" y="124" textAnchor="middle" fill="#a78bfa" fontSize="11" fontFamily="monospace">SW1</text>
      <line x1="235" y1="138" x2="108" y2="178" stroke="#4ade80" strokeWidth="1.5"/>
      <rect x="38" y="178" width="140" height="42" rx="6" fill={fill} stroke="#4ade80" strokeWidth="1.5"/>
      <text x="108" y="196" textAnchor="middle" fill="#4ade80" fontSize="9" fontFamily="monospace">VLAN 10 | Fa0/1–Fa0/5</text>
      <text x="108" y="212" textAnchor="middle" fill={lbl} fontSize="8" fontFamily="monospace">192.168.10.0/24  GW: 192.168.10.1</text>
      <line x1="285" y1="138" x2="392" y2="178" stroke="#f9a8d4" strokeWidth="1.5"/>
      <rect x="322" y="178" width="140" height="42" rx="6" fill={fill} stroke="#f9a8d4" strokeWidth="1.5"/>
      <text x="392" y="196" textAnchor="middle" fill="#f9a8d4" fontSize="9" fontFamily="monospace">VLAN 20 | Fa0/6–Fa0/10</text>
      <text x="392" y="212" textAnchor="middle" fill={lbl} fontSize="8" fontFamily="monospace">192.168.20.0/24  GW: 192.168.20.1</text>
    </svg>);},
  ospf_topo: ({theme='light'}) => { const {bg,fill,lbl}=mkS(theme); return (
    <svg viewBox="0 0 520 210" className="w-full rounded-2xl p-3" style={{maxHeight:195,background:bg}}>
      <rect x="207" y="5" width="80" height="48" rx="8" fill={fill} stroke="#60a5fa" strokeWidth="2"/>
      <text x="247" y="27" textAnchor="middle" fill="#60a5fa" fontSize="11" fontFamily="monospace">R1</text>
      <text x="247" y="43" textAnchor="middle" fill={lbl} fontSize="8" fontFamily="monospace">192.168.1.1</text>
      <rect x="56" y="128" width="80" height="48" rx="8" fill={fill} stroke="#4ade80" strokeWidth="2"/>
      <text x="96" y="150" textAnchor="middle" fill="#4ade80" fontSize="11" fontFamily="monospace">R2</text>
      <text x="96" y="165" textAnchor="middle" fill={lbl} fontSize="8" fontFamily="monospace">10.0.1.2</text>
      <rect x="358" y="128" width="80" height="48" rx="8" fill={fill} stroke="#f9a8d4" strokeWidth="2"/>
      <text x="398" y="150" textAnchor="middle" fill="#f9a8d4" fontSize="11" fontFamily="monospace">R3</text>
      <text x="398" y="165" textAnchor="middle" fill={lbl} fontSize="8" fontFamily="monospace">10.0.2.2</text>
      <line x1="222" y1="53" x2="122" y2="128" stroke="#fbbf24" strokeWidth="1.5"/>
      <line x1="272" y1="53" x2="368" y2="128" stroke="#fbbf24" strokeWidth="1.5"/>
      <line x1="136" y1="152" x2="358" y2="152" stroke="#fbbf24" strokeWidth="1.5" strokeDasharray="5,2"/>
      <text x="188" y="82" fill={lbl} fontSize="8" fontFamily="monospace">10.0.1.0/30</text>
      <text x="310" y="82" fill={lbl} fontSize="8" fontFamily="monospace">10.0.2.0/30</text>
      <text x="228" y="146" fill={lbl} fontSize="8" fontFamily="monospace">10.0.3.0/30</text>
      <ellipse cx="247" cy="150" rx="228" ry="48" fill="none" stroke="#fbbf24" strokeWidth="1" strokeDasharray="8,3" opacity="0.35"/>
      <text x="78" y="197" fill="#fbbf24" fontSize="9" fontFamily="monospace">OSPF Area 0</text>
    </svg>);},
  acl_topo: ({theme='light'}) => { const {bg,fill,lbl}=mkS(theme); return (
    <svg viewBox="0 0 520 182" className="w-full rounded-2xl p-3" style={{maxHeight:168,background:bg}}>
      <rect x="16" y="60" width="88" height="38" rx="7" fill={fill} stroke="#4ade80" strokeWidth="2"/>
      <text x="60" y="81" textAnchor="middle" fill="#4ade80" fontSize="10" fontFamily="monospace">LAN-A</text>
      <text x="60" y="93" textAnchor="middle" fill={lbl} fontSize="8" fontFamily="monospace">10.0.1.0/24</text>
      <rect x="192" y="50" width="85" height="58" rx="8" fill={fill} stroke="#f97316" strokeWidth="2"/>
      <text x="234" y="76" textAnchor="middle" fill="#f97316" fontSize="12" fontFamily="monospace">R1</text>
      <text x="234" y="94" textAnchor="middle" fill="#f97316" fontSize="8" fontFamily="monospace">ACL כאן</text>
      <line x1="104" y1="79" x2="192" y2="79" stroke="#4ade80" strokeWidth="1.5"/>
      <rect x="357" y="16" width="88" height="38" rx="7" fill={fill} stroke="#60a5fa" strokeWidth="2"/>
      <text x="401" y="38" textAnchor="middle" fill="#60a5fa" fontSize="10" fontFamily="monospace">Server</text>
      <text x="401" y="50" textAnchor="middle" fill={lbl} fontSize="8" fontFamily="monospace">10.0.2.10</text>
      <rect x="357" y="107" width="88" height="38" rx="7" fill={fill} stroke="#ef4444" strokeWidth="2"/>
      <text x="401" y="128" textAnchor="middle" fill="#ef4444" fontSize="10" fontFamily="monospace">LAN-B</text>
      <text x="401" y="140" textAnchor="middle" fill={lbl} fontSize="8" fontFamily="monospace">10.0.3.0/24</text>
      <line x1="277" y1="68" x2="357" y2="38" stroke="#60a5fa" strokeWidth="1.5"/>
      <line x1="277" y1="92" x2="357" y2="116" stroke="#ef4444" strokeWidth="1.5"/>
      <text x="306" y="115" fill="#ef4444" fontSize="15" fontWeight="bold">✗</text>
    </svg>);},
  dhcp_relay: ({theme='light'}) => { const {bg,fill,lbl}=mkS(theme); return (
    <svg viewBox="0 0 520 212" className="w-full rounded-2xl p-3" style={{maxHeight:196,background:bg}}>
      <rect x="372" y="80" width="118" height="50" rx="8" fill={fill} stroke="#fbbf24" strokeWidth="2"/>
      <text x="431" y="102" textAnchor="middle" fill="#fbbf24" fontSize="10" fontFamily="monospace">DHCP Server</text>
      <text x="431" y="118" textAnchor="middle" fill={lbl} fontSize="8" fontFamily="monospace">10.1.1.10</text>
      <rect x="200" y="80" width="88" height="50" rx="8" fill={fill} stroke="#60a5fa" strokeWidth="2"/>
      <text x="244" y="108" textAnchor="middle" fill="#60a5fa" fontSize="12" fontFamily="monospace">R1</text>
      <line x1="288" y1="105" x2="372" y2="105" stroke="#fbbf24" strokeWidth="1.5" strokeDasharray="4,2"/>
      <text x="330" y="97" fill="#fbbf24" fontSize="8" fontFamily="monospace">10.1.1.0/24</text>
      <rect x="56" y="80" width="80" height="38" rx="7" fill={fill} stroke="#a78bfa" strokeWidth="2"/>
      <text x="96" y="104" textAnchor="middle" fill="#a78bfa" fontSize="11" fontFamily="monospace">SW1</text>
      <line x1="136" y1="99" x2="200" y2="99" stroke="#60a5fa" strokeWidth="1.5"/>
      <text x="168" y="92" fill={lbl} fontSize="8" fontFamily="monospace">192.168.1.0/24</text>
      {[{x:20,n:'PC1'},{x:98,n:'PC2'}].map((p,i)=>(
        <g key={i}><rect x={p.x} y={158} width="54" height="28" rx="5" fill={fill} stroke="#4ade80" strokeWidth="1.5"/>
          <text x={p.x+27} y={175} textAnchor="middle" fill="#4ade80" fontSize="9" fontFamily="monospace">{p.n}</text>
          <text x={p.x+27} y={183} textAnchor="middle" fill={lbl} fontSize="7" fontFamily="monospace">DHCP?</text>
          <line x1={p.x+27} y1="158" x2="86" y2="118" stroke="#4ade80" strokeWidth="1"/></g>))}
      <text x="55" y="27" fill="#60a5fa" fontSize="9" fontFamily="monospace">ip helper-address מוגדר על ממשק R1 הפונה ל-LAN</text>
    </svg>);}
};

const isHeb = s => /[\u0590-\u05FF]/.test(s);

const Q_DB = [
// ── חומרה ──
{id:1,cat:"חומרה",diff:"קל",type:"mc",q:"מהו תפקידו של תהליך ה-POST?",options:["טעינת מערכת ההפעלה ל-RAM","בדיקת תקינות חומרה לפני עליית המערכת","הקצאת IP לכרטיס הרשת","גיבוי BIOS"],correct:1,exp:"POST = Power On Self Test. BIOS בודק מעבד, זיכרון ועוד לפני מסירת שליטה ל-Bootloader."},
{id:2,cat:"חומרה",diff:"קל",type:"mc",q:"מה ההבדל בין HDD ל-SSD?",options:["HDD עמיד יותר לזעזועים","SSD = שבבי פלאש, HDD = פלטות מגנטיות","HDD רק ב-SATA","SSD תמיד קטן מ-HDD"],correct:1,exp:"SSD = NAND Flash ללא חלקים נעים. HDD = דיסקיות מגנטיות מסתובבות."},
{id:5,cat:"חומרה",diff:"קל",type:"mc",q:"מה הוא זיכרון RAM?",options:["אחסון קבוע לקבצים","זיכרון נדיף לעבודה זמנית של תוכניות פועלות","גיבוי ל-ROM","שבב עיבוד"],correct:1,exp:"RAM = Random Access Memory. נדיף – מתאפס בכיבוי. משמש לריצת תוכניות."},
{id:6,cat:"חומרה",diff:"קל",type:"mc",q:"מה ה-BIOS?",options:["מערכת הפעלה","קושחה שמאתחלת חומרה ומפנה לדיסק","תוכנת אנטי-וירוס","כרטיס רשת"],correct:1,exp:"BIOS (Basic Input/Output System) = קושחה בשבב ROM שרצה ראשון ומאתחלת את החומרה."},
{id:8,cat:"חומרה",diff:"קבוד",type:"mc",q:"מה ההבדל בין מעבד ו-GPU?",options:["GPU מהיר יותר תמיד","CPU לעיבוד כללי סידורי, GPU לעיבוד מקבילי המוני","אותו דבר","CPU לרשתות, GPU לגרפיקה בלבד"],correct:1,exp:"CPU = ליבות מעטות ועוצמתיות לסידרה. GPU = אלפי ליבות קטנות לעיבוד מקבילי (גרפיקה, AI)."},
// ── OSI / רשתות ──
{id:10,cat:"רשתות ו-OSI",diff:"קל",type:"mc",q:"באיזו שכבת OSI פועל Switch סטנדרטי?",options:["שכבה 1 (Physical) – מחבר כבלים בלבד","שכבה 2 (Data Link) – מחליט לפי MAC Address","שכבה 3 (Network) – מנתב לפי IP","שכבה 4 (Transport) – מנהל TCP/UDP"],correct:1,exp:"Switch = שכבה 2. מחליט לפי MAC. Router = שכבה 3.",learn:"שכבות OSI רלוונטיות:\n• שכבה 1 (Physical): ביטים, כבלים, Hub – מציף הכל\n• שכבה 2 (Data Link): Frame, MAC, Switch – מעביר לפי כתובת MAC\n• שכבה 3 (Network): Packet, IP, Router – מנתב בין רשתות\n• שכבה 4 (Transport): Segment, TCP/UDP – חיבורים מקצה לקצה\n\nSwitch לומד MAC Addresses ושומר אותם בטבלת CAM. כשמגיעה מסגרת הוא שולח אותה רק לפורט הנכון, לא מציף."},
{id:11,cat:"רשתות ו-OSI",diff:"קל",type:"mc",q:"מה ההבדל המרכזי בין TCP ל-UDP?",options:["TCP מבצע בקרת זרימה ומבטיח מסירה, UDP מהיר ללא ערובה למסירה","UDP מתאים לגלישה, TCP מתאים להזרמת וידאו","TCP פועל בשכבת Network, UDP בשכבת Transport","TCP ו-UDP זהים אך TCP מוצפן"],correct:0,exp:"TCP = Connection-Oriented, אמין. UDP = Connectionless, מהיר ללא ערובה.",learn:"TCP (Transmission Control Protocol):\n• פותח חיבור עם 3-Way Handshake (SYN→SYN-ACK→ACK)\n• מספר כל Segment ומבקש אישור (ACK)\n• מבצע בקרת זרימה ועומס\n• שימושים: HTTP, FTP, SSH, מייל\n\nUDP (User Datagram Protocol):\n• ללא חיבור – שולח ומקווה שיגיע\n• מהיר יותר, overhead נמוך\n• שימושים: DNS, DHCP, VoIP, Streaming, Gaming"},
{id:12,cat:"רשתות ו-OSI",diff:"קל",type:"mc",q:"איזה פרוטוקול מתרגם כתובת IP לכתובת MAC?",options:["DHCP – מקצה כתובות IP אוטומטית","DNS – מתרגם שמות מתחם לכתובות IP","ARP – שולח Broadcast ושואל 'מי הבעלים של IP זה?'","ICMP – שולח הודעות שגיאה ובדיקות ping"],correct:2,exp:"ARP שולח Broadcast 'מי הבעלים של IP X?' ומקבל MAC בתשובה.",learn:"ARP (Address Resolution Protocol):\n1. מחשב רוצה לשלוח ל-IP 192.168.1.5\n2. שולח ARP Request (Broadcast): 'מי 192.168.1.5?'\n3. הבעלים עונה ARP Reply (Unicast): 'אני! MAC שלי XX:XX:XX'\n4. השולח שומר ב-ARP Cache למשך כמה דקות\n\nניתן לראות את ה-ARP Table עם הפקודה: show arp"},
{id:13,cat:"רשתות ו-OSI",diff:"קל",type:"mc",q:"מה ה-PDU בשכבת Transport?",options:["Bit","Frame","Packet","Segment"],correct:3,exp:"שכבה 4 = Segment (TCP) / Datagram (UDP)."},
{id:14,cat:"רשתות ו-OSI",diff:"בינוני",type:"mc",q:"מה ה-3-Way Handshake ב-TCP?",options:["SYN,ACK,FIN","SYN, SYN-ACK, ACK","SYN,SYN,ACK","HELLO,ACK,FIN"],correct:1,exp:"TCP: Client→SYN, Server→SYN-ACK, Client→ACK."},
{id:15,cat:"רשתות ו-OSI",diff:"בינוני",type:"mc",q:"מה ה-MTU הסטנדרטי של Ethernet?",options:["512 bytes","1024 bytes","1500 bytes","9000 bytes"],correct:2,exp:"MTU Ethernet = 1500 בייטים."},
{id:16,cat:"רשתות ו-OSI",diff:"קל",type:"mc",q:"כתובת MAC כוללת כמה בייטים?",options:["4","6","8","16"],correct:1,exp:"MAC = 6 בייטים (48 ביטים) = 12 ספרות הקסדצימליות."},
{id:17,cat:"רשתות ו-OSI",diff:"בינוני",type:"mc",q:"מה ה-PDU בשכבת Network?",options:["Bit","Frame","Packet","Segment"],correct:2,exp:"שכבה 3 = Packet. מכיל כתובות IP מקור ויעד."},
{id:18,cat:"רשתות ו-OSI",diff:"בינוני",type:"mc",q:"מה תפקיד ICMP?",options:["הקצאת כתובות","הודעות שגיאה ובדיקות קישוריות (ping)","ניתוב","הצפנה"],correct:1,exp:"ICMP = Internet Control Message Protocol. משמש ל-ping, traceroute, שגיאות רשת."},
{id:19,cat:"רשתות ו-OSI",diff:"קל",type:"mc",q:"מה ההבדל בין Hub ל-Switch?",options:["Hub חכם יותר","Hub מציף לכולם, Switch מעביר לפי MAC","Switch בשכבה 1","אין הבדל"],correct:1,exp:"Hub = שכבה 1, מציף. Switch = שכבה 2, מעביר ממוקד."},
{id:501,cat:"רשתות ו-OSI",diff:"בינוני",type:"mc",q:"מהי כתובת ה-MAC Broadcast?",options:["00:00:00:00:00:00","FF:FF:FF:FF:FF:FF","FF:00:FF:00:FF:00","AA:BB:CC:DD:EE:FF"],correct:1,exp:"FF:FF:FF:FF:FF:FF = Broadcast – נשלח לכל ההתקנים ברשת המקומית."},
{id:502,cat:"רשתות ו-OSI",diff:"בינוני",type:"mc",q:"מה ה-Full-Duplex?",options:["שידור לכיוון אחד","שידור וקבלה בו-זמנית","שידור לסירוגין","מצב אלחוטי"],correct:1,exp:"Full-Duplex = שידור וקבלה בו-זמנית (כמו שיחת טלפון). Half-Duplex = לסירוגין (כמו ווקי-טוקי)."},
{id:503,cat:"רשתות ו-OSI",diff:"קבוד",type:"mc",q:"מה CSMA/CD?",options:["פרוטוקול הצפנה","מנגנון גישה למדיום ב-Ethernet לזיהוי וטיפול בהתנגשויות","פרוטוקול ניתוב","שיטת תיוג VLAN"],correct:1,exp:"CSMA/CD = Carrier Sense Multiple Access/Collision Detection. מנגנון ב-Ethernet לטיפול בהתנגשויות בחצי דופלקס."},
// ── IPv4 ──
{id:20,cat:"IPv4 ו-Subnetting",diff:"קל",type:"mc",q:"איזו כתובת היא Loopback?",options:["192.168.1.1","127.0.0.1","169.254.0.1","10.0.0.1"],correct:1,exp:"127.0.0.0/8 = Loopback. 127.0.0.1 = localhost."},
{id:21,cat:"IPv4 ו-Subnetting",diff:"קל",type:"mc",q:"מסכת רשת של /24?",options:["255.255.0.0","255.255.255.0","255.0.0.0","255.255.255.128"],correct:1,exp:"/24 = 255.255.255.0"},
{id:22,cat:"IPv4 ו-Subnetting",diff:"בינוני",type:"mc",q:"כמה מארחים שמישים ב-/28?",options:["14","16","30","62"],correct:0,exp:"2^4=16 כתובות. מינוס 2 (רשת+Broadcast) = 14 שמישות."},
{id:23,cat:"IPv4 ו-Subnetting",diff:"קל",type:"mc",q:"מחשב קיבל 169.254.20.5 – מה קרה?",options:["DNS כשל","שרת DHCP לא זמין (APIPA)","הנתב לא מוגדר","כרטיס רשת תקול"],correct:1,exp:"APIPA (169.254.x.x) = כתובת אוטומטית כשאין DHCP."},
{id:24,cat:"IPv4 ו-Subnetting",diff:"קל",type:"mc",q:"כתובת Broadcast ברשת 192.168.1.0/24?",options:["192.168.1.0","192.168.1.1","192.168.1.254","192.168.1.255"],correct:3,exp:"/24 → כל ביטי המארח דלוקים = .255."},
{id:25,cat:"IPv4 ו-Subnetting",diff:"בינוני",type:"mc",q:"כמה תת-רשתות /24 ניתן לחלק מרשת /8?",options:["256","65536","16777216","1024"],correct:1,exp:"2^(24-8) = 2^16 = 65,536."},
{id:26,cat:"IPv4 ו-Subnetting",diff:"קל",type:"mc",q:"מה כתובת הרשת (Network ID) של 192.168.5.70/24?",options:["192.168.5.70","192.168.5.0","192.168.5.1","192.168.0.0"],correct:1,exp:"/24 → שלוש אוקטטות ראשונות + 0 = 192.168.5.0."},
{id:27,cat:"IPv4 ו-Subnetting",diff:"בינוני",type:"mc",q:"מה מסכת Wildcard של /24?",options:["255.255.255.0","0.0.0.255","255.0.0.0","0.255.255.255"],correct:1,exp:"Wildcard = הפוך של Subnet Mask. /24 → 255.255.255.0 → Wildcard = 0.0.0.255."},
{id:504,cat:"IPv4 ו-Subnetting",diff:"קבוד",type:"mc",q:"כמה כתובות מארח שמישות ב-/30?",options:["2","4","6","8"],correct:0,exp:"2^2=4 כתובות. מינוס 2 = 2 שמישות. אידיאלי לקישורי WAN Point-to-Point."},
{id:505,cat:"IPv4 ו-Subnetting",diff:"קבוד",type:"mc",q:"מה כתובת הרשת (Network ID) של 10.0.0.45/28?",options:["10.0.0.32","10.0.0.48","10.0.0.45","10.0.0.0"],correct:0,exp:"/28 = בלוקים של 16. 45÷16=2 שאריות 13. הבלוק = 10.0.0.32 עד 10.0.0.47."},
{id:506,cat:"IPv4 ו-Subnetting",diff:"בינוני",type:"mc",q:"מה טווח כתובות Class B הפרטיות?",options:["10.0.0.0–10.255.255.255","172.16.0.0–172.31.255.255","192.168.0.0–192.168.255.255","169.254.0.0–169.254.255.255"],correct:1,exp:"RFC 1918: Class A=10.0.0.0/8, Class B=172.16.0.0–172.31.255.255, Class C=192.168.0.0/16."},
// ── IPv6 ──
{id:30,cat:"IPv6",diff:"קל",type:"mc",q:"כמה ביטים בכתובת IPv6?",options:["32","64","128","256"],correct:2,exp:"IPv6 = 128 ביטים = 8 קבוצות של 4 ספרות hex."},
{id:31,cat:"IPv6",diff:"קל",type:"mc",q:"כתובת FE80:: היא?",options:["Global Unicast","Link-Local","Unique Local","Multicast"],correct:1,exp:"FE80::/10 = Link-Local. לא מנותבת."},
{id:32,cat:"IPv6",diff:"קל",type:"mc",q:"כתובת Loopback ב-IPv6?",options:["127.0.0.1","::1","FF02::1","FE80::1"],correct:1,exp:"::1 = Loopback IPv6 (כמו 127.0.0.1 ב-IPv4)."},
{id:33,cat:"IPv6",diff:"בינוני",type:"mc",q:"מה מחליף Broadcast ב-IPv6?",options:["Anycast","Multicast","Unicast","אין תחליף"],correct:1,exp:"IPv6 לא משתמש ב-Broadcast. במקומו Multicast."},
{id:34,cat:"IPv6",diff:"בינוני",type:"mc",q:"מה SLAAC?",options:["הצפנה","הקצאת כתובות אוטומטית ללא DHCP","ניתוב","בדיקת תקינות"],correct:1,exp:"SLAAC = Stateless Address Autoconfiguration. מכשיר בונה כתובת מקידומת הנתב."},
{id:507,cat:"IPv6",diff:"בינוני",type:"mc",q:"מה NDP ב-IPv6?",options:["הצפנת תעבורה","גילוי שכנים (מחליף ARP)","ניתוב","הקצאת IP"],correct:1,exp:"NDP = Neighbor Discovery Protocol. מחליף ARP ב-IPv6."},
{id:508,cat:"IPv6",diff:"קבוד",type:"mc",q:"מה הייצוג המקוצר של 2001:0DB8:0000:0000:0000:FF00:0042:8329?",options:["2001:DB8::FF00:42:8329","2001:DB8:0:FF00:42:8329","2001::FF00:42:8329","2001:DB8::FF:42:8329"],correct:0,exp:"מוחקים אפסים מובילים + מחליפים קבוצות אפסים רצופות ב-:: פעם אחת."},
// ── מתגים ו-VLAN ──
{id:40,cat:"מתגים ו-VLAN",diff:"קל",type:"mc",q:"מה תפקיד חיבור Trunk בין מתגים?",options:["לחלק כתובות IP בין מתגים אוטומטית","להעביר תעבורה של מספר VLANs על קישור פיזי אחד עם תיוג 802.1Q","למנוע לולאות ברשת על ידי חסימת נתיבים כפולים","להגביל רוחב פס על פורטים ספציפיים"],correct:1,exp:"Trunk + 802.1Q = מספר VLANs על קישור פיזי יחיד.",learn:"Trunk vs Access:\n• Access Port: שייך ל-VLAN אחד בלבד – לחיבור מחשבים\n• Trunk Port: מעביר מספר VLANs – לחיבור מתג–מתג או מתג–נתב\n\n802.1Q תיוג:\n• כל Frame מקבל תג 4 בייטים עם VLAN ID\n• Native VLAN עובר ללא תיוג\n\nפקודות:\n• switchport mode trunk\n• switchport trunk allowed vlan [list]"},
{id:41,cat:"מתגים ו-VLAN",diff:"קל",type:"mc",q:"Native VLAN ברירת מחדל ב-Cisco?",options:["0","1","10","99"],correct:1,exp:"VLAN 1 = Native VLAN default."},
{id:42,cat:"מתגים ו-VLAN",diff:"קל",type:"mc",q:"מה קורה ל-Frame עם MAC לא מוכר במתג?",options:["נמחק","מוחזר לשולח","הצפה לכל הפורטים (Flood)","מועבר לנתב"],correct:2,exp:"Unknown Unicast Flooding – מתג מציף לכולם חוץ מהפורט המקורי."},
{id:43,cat:"מתגים ו-VLAN",diff:"בינוני",type:"mc",q:"מה תפקיד פרוטוקול STP (Spanning Tree)?",options:["פרוטוקול לניתוב חבילות IP בין רשתות שונות","פרוטוקול המונע לולאות ברשת מתגים על ידי חסימת נתיבים עודפים","פרוטוקול לניהול גישה למדיה ב-Wi-Fi","פרוטוקול לאבטחת גישה ל-VLAN"],correct:1,exp:"Spanning Tree Protocol (802.1D) מחסם נתיבים עודפים למניעת לולאות.",learn:"למה STP נדרש?\n• רשת מתגים עם חיבורים מרובים = לולאות\n• לולאה = Broadcast Storm שמשתק את הרשת\n\nכיצד STP פועל:\n1. בחירת Root Bridge (מתג עם Bridge ID נמוך)\n2. כל מתג מוצא Shortest Path לRoot Bridge\n3. נתיבים עודפים → Blocking State\n4. אם נתיב ראשי נופל → נתיב חלופי עולה\n\nRSTP (802.1w) = גרסה מהירה יותר (שניות לעומת 30-50 שניות)"},
{id:44,cat:"מתגים ו-VLAN",diff:"בינוני",type:"mc",q:"Native VLAN ב-Trunk?",options:["VLAN המהיר","VLAN שתעבורתו עוברת ללא תיוג","VLAN יחיד מורשה","VLAN ניהולי"],correct:1,exp:"Native VLAN = מסגרות עוברות ב-Trunk ללא תיוג 802.1Q."},
{id:509,cat:"מתגים ו-VLAN",diff:"קבוד",type:"mc",q:"מה RSTP?",options:["גרסה מהירה של STP עם זמן התאוששות קצר יותר","פרוטוקול הצפנה","שיטת תיוג VLANs","פרוטוקול ניתוב"],correct:0,exp:"RSTP (802.1w) = Rapid STP. מתכנס בשניות לעומת STP שלוקח 30-50 שניות."},
{id:511,cat:"מתגים ו-VLAN",diff:"בינוני",type:"mc",q:"מה PortFast ב-STP?",options:["האצת פורט Trunk","מאפשר לפורט Access לעלות מיד ללא המתנת STP","מניעת לולאות","הגבלת רוחב פס"],correct:1,exp:"PortFast = דוחה המתנת STP (30-50 שניות) לפורטים של התקני קצה. מקצר זמן עלייה."},
// ── ניתוב ──
{id:50,cat:"ניתוב ו-OSPF",diff:"קל",type:"mc",q:"מה המדד (Metric) שבו OSPF משתמש לבחירת הנתיב?",options:["Hop Count – מספר הקפיצות, כמו ב-RIP","Cost – מחושב לפי רוחב הפס של הממשק","Delay – זמן העברת החבילה","Reliability – אמינות הקישור"],correct:1,exp:"OSPF = Cost. Cost = 100,000,000 / Bandwidth. ערך נמוך = עדיף.",learn:"OSPF Cost:\n• Cost = 100,000,000 / Bandwidth(bps)\n• FastEthernet (100 Mbps) → Cost = 1\n• GigabitEthernet → Cost = 1 (זהה, תיקון ידני מומלץ)\n• Serial T1 (1.544 Mbps) → Cost = 64\n\nOSPF בוחר נתיב עם Cost כולל נמוך.\nניתן לשנות: ip ospf cost [value]\nRIP סופר קפיצות בלבד – OSPF מבוסס על רוחב פס."},
{id:51,cat:"ניתוב ו-OSPF",diff:"בינוני",type:"mc",q:"מה ה-Administrative Distance של Static Route?",options:["0 – זהה ל-Connected Route, הכי מהימן","1 – גבוה מ-Connected אך עדיף על כל פרוטוקול דינמי","90 – זהה ל-EIGRP Internal","110 – זהה ל-OSPF"],correct:1,exp:"Connected=0, Static=1, OSPF=110, RIP=120.",learn:"Administrative Distance (AD) – מהימנות המקור:\n• 0 – Connected (ישירות מחובר)\n• 1 – Static Route\n• 90 – EIGRP Internal\n• 110 – OSPF\n• 120 – RIP\n\nכשיש שני נתיבים לאותו יעד ממקורות שונים,\nהנתב בוחר את זה עם ה-AD הנמוך ביותר.\nFloating Static Route = Static עם AD גבוה (לדוגמה 200) – משמש כגיבוי."},
{id:52,cat:"ניתוב ו-OSPF",diff:"בינוני",type:"mc",q:"מה מגבלת Hop Count של פרוטוקול RIP, וכמה קפיצות נחשבות Unreachable?",options:["עד 10 קפיצות תקניות, 11 = Unreachable","עד 15 קפיצות, קפיצה 16 = Unreachable","עד 255 קפיצות ללא מגבלה מעשית","עד 30 קפיצות, 31 = Unreachable"],correct:1,exp:"RIP מקסימום 15 קפיצות. קפיצה 16 = Unreachable. בגלל זה RIP לא מתאים לרשתות גדולות.",learn:"RIP (Routing Information Protocol):\n• Metric = Hop Count (מספר נתבים)\n• מגבלה: 15 קפיצות. 16 = Unreachable (מניעת לולאות)\n• Convergence איטי מ-OSPF\n• RIPv1: Classful. RIPv2: Classless + VLSM\n• לא מתאים לרשתות גדולות"},
{id:53,cat:"ניתוב ו-OSPF",diff:"קבוד",type:"mc",q:"מה DR (Designated Router) ב-OSPF ולמה הוא נדרש?",options:["נתב ראשי שעליו עובר כל הטראפיק ברשת","נתב הנבחר ברשת Multi-Access לריכוז חילופי LSA ולמניעת Flooding מיותר","נתב בעל ה-Router-ID הנמוך ביותר ברשת","נתב המחובר לאינטרנט ומפרסם Default Route"],correct:1,exp:"DR = Designated Router. נבחר ב-Ethernet לצמצם LSA flooding.",learn:"DR ב-OSPF:\n• ברשת Ethernet – בלי DR כל נתב מקים Adjacency עם כולם = n(n-1)/2 קשרים\n• עם DR: כולם מקימים Adjacency עם ה-DR בלבד = n-1 קשרים\n• BDR = גיבוי ל-DR\n• נבחר לפי: (1) OSPF Priority גבוה (ברירת מחדל=1), (2) Router-ID גבוה\n• Priority 0 = לא מועמד ל-DR"},
{id:54,cat:"ניתוב ו-OSPF",diff:"קבוד",type:"mc",q:"מה Hello Interval ב-OSPF ב-Ethernet, ומה קורה אם לא מגיע Hello בזמן ה-Dead Interval?",options:["Hello כל 5 שניות, Dead = 15 שניות, ואז הנתב מאתחל","Hello כל 10 שניות, Dead = 40 שניות, ואז השכן מוסר מהטבלה","Hello כל 30 שניות, Dead = 120 שניות, רק בקישורי Serial","Hello כל 60 שניות, Dead = 240 שניות, ב-Broadcast בלבד"],correct:1,exp:"Ethernet: Hello=10s, Dead=40s. Serial: Hello=30s, Dead=120s.",learn:"OSPF Timers:\n• Ethernet: Hello=10s, Dead=40s (4×Hello)\n• Serial P2P: Hello=30s, Dead=120s\n\nהמשמעות:\nהנתב שולח Hello כל 10 שניות.\nאם לא מגיע Hello ב-40 שניות → שכן מוכרז 'מת' → עדכון Routing Table.\n\n⚠️ שני נתבים חייבים לשתף Hello ו-Dead Interval זהים, אחרת לא תיווצר Adjacency!"},
{id:513,cat:"ניתוב ו-OSPF",diff:"קבוד",type:"mc",q:"מה ABR ב-OSPF?",options:["נתב גיבוי","נתב המחבר בין Areas שונות","נתב עם Router-ID גבוה","נתב ראשי"],correct:1,exp:"ABR = Area Border Router. מחבר Area 0 (backbone) ל-Areas אחרים, מחזיק LSA משני הצדדים."},
{id:514,cat:"ניתוב ו-OSPF",diff:"בינוני",type:"mc",q:"מה ה-Router-ID ב-OSPF ללא Loopback?",options:["הכתובת הגבוהה ביותר של ממשק פעיל","הכתובת הנמוכה ביותר","0.0.0.0","חייב ידני"],correct:0,exp:"ללא Loopback וללא הגדרה ידנית: Router-ID = כתובת ה-IP הגבוהה ביותר של ממשק פעיל."},
{id:515,cat:"ניתוב ו-OSPF",diff:"קבוד",type:"mc",q:"מה Floating Static Route?",options:["Static Route עם AD גבוה הנכנס לתוקף רק כש-Route הראשי נופל","Static Route ל-IPv6","Default Route","Static Route עם Metric גבוה"],correct:0,exp:"Floating Static Route = Static Route עם AD גבוה (כמו 200). משמש כגיבוי לנתיב דינמי."},
// ── שירותי רשת ──
{id:60,cat:"שירותי רשת",diff:"קל",type:"mc",q:"מה תפקיד שרת DNS?",options:["להקצות כתובות IP אוטומטית להתקנים ברשת","לתרגם שמות מתחם (כמו google.com) לכתובות IP","לנתב חבילות בין רשתות שונות","לסנן תעבורה לפי כללי אבטחה"],correct:1,exp:"DNS = שם→IP.",learn:"DNS (Domain Name System):\n\nתהליך רזולוציה:\n1. מחשב שואל: 'מה ה-IP של www.google.com?'\n2. DNS Resolver המקומי בודק Cache\n3. אם אין → שואל Root DNS Server\n4. Root מפנה ל-TLD (.com)\n5. TLD מפנה ל-Authoritative DNS של google.com\n6. מחזיר IP: 142.250.x.x\n\nפורט: 53 UDP (בדרך כלל) / TCP (Zone Transfer)\nרשומות חשובות: A (IPv4), AAAA (IPv6), MX (מייל), CNAME (alias)"},
{id:61,cat:"שירותי רשת",diff:"קל",type:"mc",q:"מה הסדר הנכון של תהליך DORA ב-DHCP?",options:["Discover → Offer → Request → ACK","Discover → Request → Offer → ACK","Request → Offer → Discover → ACK","Offer → Discover → Request → ACK"],correct:0,exp:"DORA: D→O→R→A.",learn:"תהליך DHCP DORA:\n1. DISCOVER – הלקוח שולח Broadcast: 'יש כאן שרת DHCP?'\n2. OFFER – שרת DHCP מציע כתובת IP פנויה\n3. REQUEST – הלקוח מבקש רשמית את הכתובת שהוצעה\n4. ACK – השרת מאשר והלקוח מקבל: IP, Mask, Gateway, DNS, Lease Time\n\nהודעות DISCOVER ו-REQUEST = Broadcast (לפני שיש IP).\nכל ההודעות = UDP, פורטים 67 (שרת) ו-68 (לקוח)."},
{id:62,cat:"שירותי רשת",diff:"קל",type:"mc",q:"פורט HTTP?",options:["21","22","80","443"],correct:2,exp:"HTTP=80, HTTPS=443, FTP=21, SSH=22."},
{id:63,cat:"שירותי רשת",diff:"בינוני",type:"mc",q:"Lease Time ב-DHCP?",options:["זמן התחברות","פרק זמן שהלקוח מורשה לשמור כתובת","מרווח בין Discovers","השהיה ב-ARP"],correct:1,exp:"Lease Time = כמה זמן הכתובת תקפה."},
{id:64,cat:"שירותי רשת",diff:"קל",type:"mc",q:"פורט DNS?",options:["25","53","80","443"],correct:1,exp:"DNS=53 (UDP)."},
{id:516,cat:"שירותי רשת",diff:"בינוני",type:"mc",q:"מה SMTP?",options:["פרוטוקול לקבלת מייל","פרוטוקול לשליחת מייל (פורט 25)","פרוטוקול FTP","פרוטוקול ניהול"],correct:1,exp:"SMTP = Simple Mail Transfer Protocol. פורט 25 (או 587 עם TLS). לשליחה. POP3/IMAP לקבלה."},
{id:517,cat:"שירותי רשת",diff:"בינוני",type:"mc",q:"מה ההבדל בין POP3 ל-IMAP?",options:["POP3 מוריד ומוחק מהשרת, IMAP מסנכרן ומשאיר בשרת","IMAP מוריד ומוחק, POP3 מסנכרן","זהים","POP3 מהיר יותר"],correct:0,exp:"POP3 (פורט 110) = מוריד ומוחק מהשרת. IMAP (פורט 143) = מסנכרן ומשאיר – מתאים למספר מכשירים."},
{id:520,cat:"שירותי רשת",diff:"קל",type:"mc",q:"מה FTP?",options:["פרוטוקול הדפסה","פרוטוקול העברת קבצים (פורטים 20, 21)","פרוטוקול מייל","פרוטוקול גלישה"],correct:1,exp:"FTP = File Transfer Protocol. פורט 21 (שליטה), פורט 20 (נתונים)."},
// ── ACL ואבטחה ──
{id:70,cat:"ACL ואבטחה",diff:"בינוני",type:"mc",q:"היכן מומלץ למקם Standard ACL על נתב?",options:["קרוב ליעד – כדי למנוע חסימה מיותרת של תעבורה לרשתות אחרות","קרוב למקור – כדי לעצור תעבורה מוקדם ולחסוך רוחב פס","על ממשק ה-WAN – כי שם כל התעבורה עוברת","לא משנה – ACL פועל אותו דבר בכל מיקום"],correct:0,exp:"Standard ACL בודק מקור בלבד → ממקמים קרוב ליעד.",learn:"Standard ACL vs Extended ACL:\n\nStandard ACL (מספרים 1-99):\n• בודק מקור בלבד\n• ממקמים קרוב ליעד (אחרת חוסם גם תעבורה לגיטימית)\n\nExtended ACL (מספרים 100-199):\n• בודק: מקור + יעד + פרוטוקול + פורט\n• ממקמים קרוב למקור (כדי לעצור מוקדם)\n\nדוגמה:\naccess-list 10 deny 192.168.1.0 0.0.0.255\naccess-list 10 permit any"},
{id:71,cat:"ACL ואבטחה",diff:"קל",type:"mc",q:"מה Implicit Deny בסוף כל ACL?",options:["כלל מובלע שמאפשר תעבורה שלא הוגדרה בכללים","כלל מובלע שחוסם אינטרנט בלבד, ומאפשר LAN","כלל מובלע שחוסם כל תעבורה שלא אושרה במפורש","כלל שמדלג על פורטים שאין להם כלל מותאם"],correct:2,exp:"deny any any מובלע בסוף כל ACL.",learn:"Implicit Deny:\n• בסוף כל ACL יש כלל deny any any מובלע (לא נראה ב-show)\n• כל חבילה שלא התאימה לאף כלל → נחסמת\n• זו הסיבה שחובה להוסיף: access-list 10 permit any\n  (אחרת כל התעבורה נחסמת!)\n\nסדר עיבוד ACL:\n1. מעבר על הכללים מלמעלה למטה\n2. הכלל הראשון שמתאים – מבוצע\n3. אם אין התאמה – Implicit Deny"},
{id:72,cat:"ACL ואבטחה",diff:"בינוני",type:"mc",q:"Standard vs Extended ACL?",options:["Standard: מקור+יעד","Standard: מקור בלבד. Extended: מקור+יעד+פרוטוקול+פורט","Standard בשכבה 2","אין הבדל"],correct:1,exp:"Standard (1-99)=מקור. Extended (100-199)=מקור+יעד+פרוטוקול+פורט."},
{id:73,cat:"ACL ואבטחה",diff:"קבוד",type:"mc",q:"NAT vs PAT?",options:["NAT:1→many, PAT:many→1","NAT=1:1. PAT=many→1 ציבורית עם פורטים","PAT ישן יותר","NAT מצפין"],correct:1,exp:"PAT (NAT Overload) = כתובות פרטיות רבות → IP ציבורי אחד + פורטים שונים."},
{id:524,cat:"ACL ואבטחה",diff:"בינוני",type:"mc",q:"מה הבדל enable secret ל-enable password?",options:["enable password חזוקה","enable secret מוצפנת MD5","זהות","enable secret ל-SSH בלבד"],correct:1,exp:"enable secret = הצפנת MD5 חזקה. enable password = הצפנה חלשה או ללא."},
{id:525,cat:"ACL ואבטחה",diff:"בינוני",type:"mc",q:"מה VPN?",options:["רשת אלחוטית","ערוץ מוצפן מאובטח מעל רשת ציבורית","פרוטוקול ניתוב","פרוטוקול ניהול"],correct:1,exp:"VPN = Virtual Private Network. מצפין תעבורה מעל רשת ציבורית (אינטרנט) ומאפשר גישה מאובטחת."},
// ── CLI פקודות ──
{id:100,cat:"CLI פקודות",diff:"קל",type:"cli",
  q:'הגדר סיסמת כניסה מוצפנת (Type 5) לנתב. הסיסמה: "CISCO123".',
  show:"R1# configure terminal",prompt:"R1(config)# ",
  ans:["enable secret CISCO123","en secret CISCO123"],
  exp:'enable secret CISCO123 – יוצר סיסמת MD5. שגיאה נפוצה: enable password (פחות מאובטח).'},
{id:101,cat:"CLI פקודות",diff:"קל",type:"cli",
  q:"שמור את ההגדרות הנוכחיות כדי שישמרו אחרי כיבוי.",
  show:"R1(config)# end",prompt:"R1# ",
  ans:["copy running-config startup-config","copy run start","wr","write memory"],
  exp:"copy running-config startup-config שומרת מה-RAM ל-NVRAM."},
{id:102,cat:"CLI פקודות",diff:"קל",type:"cli",
  q:"הגדר על ממשק G0/0 של R1 את הכתובת 192.168.1.1/24.",
  show:"R1(config)# interface gigabitEthernet 0/0",prompt:"R1(config-if)# ",
  hint:"לאחר מכן: no shutdown",
  ans:["ip address 192.168.1.1 255.255.255.0","ip addr 192.168.1.1 255.255.255.0"],
  exp:"ip address [IP] [mask] – מגדיר כתובת. לאחר מכן no shutdown להפעלה."},
{id:103,cat:"CLI פקודות",diff:"קל",type:"cli",
  q:"ממשק G0/0 ב-Administratively Down. כיצד תפעיל אותו?",
  show:"R1(config-if)# ! (Administratively Down)",prompt:"R1(config-if)# ",
  ans:["no shutdown","no shut"],
  exp:"no shutdown מוציא ממשק ממצב Administratively Down."},
{id:104,cat:"CLI פקודות",diff:"קל",type:"cli",
  q:'צור VLAN 20 בשם "SALES" במתג SW1.',
  show:"SW1# configure terminal",prompt:"SW1(config)# [2 פקודות]",
  hint:"vlan 20 ואז name SALES",
  ans:["vlan 20\nname SALES"],
  exp:"vlan 20 יוצר VLAN. name SALES נותן שם."},
{id:105,cat:"CLI פקודות",diff:"קל",type:"cli",
  q:"שייך פורט Fa0/5 ל-VLAN 20 – Access mode. שתי פקודות.",
  show:"SW1(config)# interface fastEthernet 0/5",prompt:"SW1(config-if)# [2 פקודות]",
  ans:["switchport mode access\nswitchport access vlan 20","sw mode access\nsw access vlan 20","switchport mode access\nsw access vlan 20","sw mode access\nswitchport access vlan 20"],
  exp:"(1) switchport mode access (2) switchport access vlan 20."},
{id:106,cat:"CLI פקודות",diff:"קל",type:"cli",
  q:"הגדר פורט G0/1 ב-SW1 כ-Trunk.",
  show:"SW1(config)# interface gigabitEthernet 0/1",prompt:"SW1(config-if)# ",
  ans:["switchport mode trunk","sw mode trunk"],
  exp:"switchport mode trunk – מגדיר ממשק להעברת מספר VLANs."},
{id:107,cat:"CLI פקודות",diff:"בינוני",type:"cli",
  q:"הפעל OSPF Process 1. פרסם רשת 192.168.10.0/24 ב-Area 0.",
  show:"R1(config)# router ospf 1",prompt:"R1(config-router)# ",
  ans:["network 192.168.10.0 0.0.0.255 area 0","net 192.168.10.0 0.0.0.255 area 0"],
  exp:"network [IP] [wildcard] area [0]. Wildcard של /24 = 0.0.0.255."},
{id:108,cat:"CLI פקודות",diff:"קל",type:"cli",
  q:"הגדר Default Route ב-R1 עם Next-Hop 203.0.113.1.",
  show:"R1(config)# ",prompt:"R1(config)# ",
  ans:["ip route 0.0.0.0 0.0.0.0 203.0.113.1"],
  exp:"ip route 0.0.0.0 0.0.0.0 [Next-Hop] = Default Route."},
{id:109,cat:"CLI פקודות",diff:"בינוני",type:"cli",
  q:"הגדר ב-R1 Static Route לרשת 10.5.0.0/24 דרך 172.16.0.2.",
  show:"R1(config)# ",prompt:"R1(config)# ",
  ans:["ip route 10.5.0.0 255.255.255.0 172.16.0.2"],
  exp:"ip route [dest] [mask] [next-hop]."},
{id:110,cat:"CLI פקודות",diff:"בינוני",type:"cli",
  q:"צור Extended ACL 101 שחוסמת HTTP (פורט 80) מ-192.168.1.0/24 לשרת 10.0.0.5.",
  show:"R1(config)# ",prompt:"R1(config)# ",
  ans:["access-list 101 deny tcp 192.168.1.0 0.0.0.255 host 10.0.0.5 eq 80"],
  exp:"access-list 101 deny tcp [src wc] host [dst] eq 80."},
{id:111,cat:"CLI פקודות",diff:"בינוני",type:"cli",
  q:"בתוך DHCP Pool בשם LAN_POOL: רשת 192.168.5.0/24, שער 192.168.5.1, DNS 8.8.8.8.",
  show:"R1(config)# ip dhcp excluded-address 192.168.5.1 192.168.5.10\nR1(config)# ip dhcp pool LAN_POOL",prompt:"R1(dhcp-config)# [3 פקודות]",
  ans:["network 192.168.5.0 255.255.255.0\ndefault-router 192.168.5.1\ndns-server 8.8.8.8"],
  exp:"network, default-router, dns-server."},
{id:112,cat:"CLI פקודות",diff:"בינוני",type:"cli",
  q:"שרת DHCP ב-10.1.1.10. הגדר DHCP Relay על G0/0 של R1.",
  show:"R1(config)# interface gigabitEthernet 0/0",prompt:"R1(config-if)# ",
  ans:["ip helper-address 10.1.1.10"],
  exp:"ip helper-address [DHCP-server] ממיר Broadcast ל-Unicast."},
{id:113,cat:"CLI פקודות",diff:"קבוד",type:"cli",
  q:"הגדר ROAS על G0/0.10: VLAN 10, כתובת 192.168.10.1/24.",
  show:"R1(config)# interface gigabitEthernet 0/0.10",prompt:"R1(config-subif)# [2 פקודות]",
  ans:["encapsulation dot1q 10\nip address 192.168.10.1 255.255.255.0","encap dot1q 10\nip address 192.168.10.1 255.255.255.0"],
  exp:"encapsulation dot1q 10, אחר כך ip address."},
{id:114,cat:"CLI פקודות",diff:"קבוד",type:"cli",
  q:"קבע Router-ID של R1 ב-OSPF ל-1.1.1.1.",
  show:"R1(config)# router ospf 1",prompt:"R1(config-router)# ",
  ans:["router-id 1.1.1.1"],
  exp:"router-id [x.x.x.x] קובע Router-ID קבוע."},
{id:115,cat:"CLI פקודות",diff:"קבוד",type:"cli",
  q:"הגדר VTY 0-4 לקבל SSH בלבד עם אימות מ-Local Users.",
  show:"R1(config)# line vty 0 4",prompt:"R1(config-line)# [2 פקודות]",
  ans:["transport input ssh\nlogin local"],
  exp:"transport input ssh + login local."},
{id:116,cat:"CLI פקודות",diff:"קל",type:"cli",
  q:"הצג את טבלת הניתוב של R1.",
  show:"R1# ",prompt:"R1# ",
  ans:["show ip route","sh ip route","show ip rou"],
  exp:"show ip route = C/S/O/R בטבלת הניתוב."},
{id:117,cat:"CLI פקודות",diff:"בינוני",type:"cli",
  q:"בדוק האם OSPF Neighborship הוקם.",
  show:"R1# ",prompt:"R1# ",
  ans:["show ip ospf neighbor","sh ip ospf nei"],
  exp:"show ip ospf neighbor – State=FULL = תקין."},
{id:118,cat:"CLI פקודות",diff:"קל",type:"cli",
  q:"הצג את כל ה-VLANs ב-SW1 עם פורטים משויכים.",
  show:"SW1# ",prompt:"SW1# ",
  ans:["show vlan brief","sh vlan br"],
  exp:"show vlan brief = VLANs + פורטים."},
{id:119,cat:"CLI פקודות",diff:"קל",type:"cli",
  q:"הצג את כל ממשקי R1 עם כתובות IP וסטטוס.",
  show:"R1# ",prompt:"R1# ",
  ans:["show ip interface brief","sh ip int br"],
  exp:"show ip interface brief = ממשק + IP + סטטוס."},
{id:526,cat:"CLI פקודות",diff:"קל",type:"cli",
  q:"הגדר hostname CORE-RTR לנתב.",
  show:"Router# configure terminal",prompt:"Router(config)# ",
  ans:["hostname CORE-RTR"],
  exp:"hostname [name] משנה שם המכשיר."},
{id:527,cat:"CLI פקודות",diff:"קל",type:"cli",
  q:"הצג את ה-Running Configuration של R1.",
  show:"R1# ",prompt:"R1# ",
  ans:["show running-config","sh run"],
  exp:"show running-config = הגדרות נוכחיות ב-RAM."},
{id:528,cat:"CLI פקודות",diff:"בינוני",type:"cli",
  q:"הגדר סיסמה 'cisco' על ממשק console 0 ודרוש login.",
  show:"R1(config)# line console 0",prompt:"R1(config-line)# [2 פקודות]",
  ans:["password cisco\nlogin"],
  exp:"password [pass] + login = דרישת סיסמה בכניסה דרך Console."},
{id:529,cat:"CLI פקודות",diff:"בינוני",type:"cli",
  q:"הצפן את כל הסיסמאות הפשוטות בקובץ ה-Config.",
  show:"R1(config)# ",prompt:"R1(config)# ",
  ans:["service password-encryption","serv pass"],
  exp:"service password-encryption מצפינה Type 7 לכל הסיסמאות הפשוטות."},
{id:530,cat:"CLI פקודות",diff:"בינוני",type:"cli",
  q:"הגדר Standard ACL 10 שמתירה רק מ-192.168.1.0/24 ודחה את כל השאר.",
  show:"R1(config)# ",prompt:"R1(config)# [2 פקודות]",
  ans:["access-list 10 permit 192.168.1.0 0.0.0.255\naccess-list 10 deny any","access-list 10 permit 192.168.1.0 0.0.0.255\naccess-list 10 deny any any"],
  exp:"Standard ACL: permit [src] [wildcard]. הـImplicit Deny מטפל בשאר, אבל ניתן להוסיף deny any מפורש."},
{id:531,cat:"CLI פקודות",diff:"קבוד",type:"cli",
  q:"הפעל ממשק Loopback 0 עם כתובת 1.1.1.1/32.",
  show:"R1(config)# interface loopback 0",prompt:"R1(config-if)# ",
  ans:["ip address 1.1.1.1 255.255.255.255","ip addr 1.1.1.1 255.255.255.255"],
  exp:"ip address 1.1.1.1 255.255.255.255 (/32 = מארח בודד). Loopback לא נופל – מומלץ ל-Router-ID."},
{id:532,cat:"CLI פקודות",diff:"קבוד",type:"cli",
  q:"הגדר passive-interface על G0/1 ב-OSPF (ממשק LAN שאין בו שכנים).",
  show:"R1(config)# router ospf 1",prompt:"R1(config-router)# ",
  ans:["passive-interface gigabitEthernet 0/1","passive-interface g0/1","passive-interface gi0/1","passive-int g0/1"],
  exp:"passive-interface מונע שליחת OSPF Hello על ממשק אך ממשיך לפרסם את הרשת."},
{id:533,cat:"CLI פקודות",diff:"בינוני",type:"cli",
  q:"הצג את טבלת ה-MAC Address של SW1.",
  show:"SW1# ",prompt:"SW1# ",
  ans:["show mac address-table","sh mac add","show mac-address-table"],
  exp:"show mac address-table = מיפוי MAC→פורט שה-Switch למד."},
{id:534,cat:"CLI פקודות",diff:"קל",type:"cli",
  q:"הצג את סטטוס ממשקי ה-Layer 2 של SW1.",
  show:"SW1# ",prompt:"SW1# ",
  ans:["show interfaces status","sh int status"],
  exp:"show interfaces status = פורטים, VLAN, Duplex, Speed, סטטוס."},
{id:535,cat:"CLI פקודות",diff:"בינוני",type:"cli",
  q:"הגדר ב-OSPF Process 1 הפצת Default Route לשאר הנתבים.",
  show:"R1(config)# router ospf 1",prompt:"R1(config-router)# ",
  ans:["default-information originate","default-info originate"],
  exp:"default-information originate מפיץ Default Route ל-OSPF Neighbors."},
{id:536,cat:"CLI פקודות",diff:"בינוני",type:"cli",
  q:"הצג את טבלת OSPF Neighbors ואת ה-State שלהם.",
  show:"R1# ",prompt:"R1# ",
  ans:["show ip ospf neighbor","sh ip ospf nei"],
  exp:"show ip ospf neighbor – FULL = Neighborship תקין."},
{id:537,cat:"CLI פקודות",diff:"קבוד",type:"cli",
  q:"הגדר username admin עם סיסמה מוצפנת Admin@2024.",
  show:"R1(config)# ",prompt:"R1(config)# ",
  ans:["username admin secret Admin@2024"],
  exp:"username [name] secret [pass] = יצירת משתמש מקומי עם סיסמת MD5."},
{id:538,cat:"CLI פקודות",diff:"בינוני",type:"cli",
  q:"הצג את ה-DHCP Bindings (הקצאות כתובות פעילות) על R1.",
  show:"R1# ",prompt:"R1# ",
  ans:["show ip dhcp binding","sh ip dhcp bind"],
  exp:"show ip dhcp binding = כתובת IP שהוקצתה + MAC + תפוגה."},
// ── טופולוגיה ──
{id:130,cat:"טופולוגיה",diff:"קל",type:"topo",q:"לפי הטופולוגיה: מה ה-Default Gateway שיש להגדיר ב-PC1?",topoKey:"simple_lan",options:["192.168.1.10","192.168.1.100","192.168.1.1","192.168.1.255"],correct:2,exp:"Default Gateway = כתובת ממשק R1 ברשת המקומית = 192.168.1.1 (כפי שרשום בטופולוגיה)."},
{id:131,cat:"טופולוגיה",diff:"קל",type:"topo",q:"לפי הטופולוגיה: PC3 לא מצליח לגלוש. מה הצעד הראשון לאבחון?",topoKey:"simple_lan",options:["להחליף SW1","לאמת IP+Mask+Default Gateway של PC3","לשנות כתובת שרת","להחליף כבל"],correct:1,exp:"בפתרון תקלות: קודם מאמתים Layer 3 – IP, Mask, Default Gateway."},
{id:132,cat:"טופולוגיה",diff:"בינוני",type:"topo",q:"לפי הטופולוגיה: PC-A (VLAN10) רוצה לתקשר עם PC-C (VLAN20). מה חייב להיות מוגדר?",topoKey:"vlan_topo",options:["לחבר לאותו VLAN","ניתוב בין VLANs (ROAS)","להחליף SW1","לשנות IP"],correct:1,exp:"תקשורת בין VLANs שונים = שכבה 3 נדרשת: ROAS או L3 Switch."},
{id:133,cat:"טופולוגיה",diff:"בינוני",type:"topo",q:"לפי הטופולוגיה: איזו פקודה על פורט SW1 המחובר ל-PC-A (VLAN 10)?",topoKey:"vlan_topo",options:["switchport mode trunk","switchport mode access + switchport access vlan 10","vlan 10 name IT","spanning-tree portfast"],correct:1,exp:"התקני קצה: Access mode + שיוך VLAN 10."},
{id:134,cat:"טופולוגיה",diff:"בינוני",type:"topo",q:"לפי הטופולוגיה: איזו פקודה חסרה ב-R1 כדי שPC1 יגיע ל-PC3?",topoKey:"two_routers",options:["ip route 192.168.2.0 255.255.255.0 10.0.0.2","ip route 192.168.1.0 255.255.255.0 10.0.0.1","ip dhcp pool LAN","router ospf 1"],correct:0,exp:"R1 לא מכיר 192.168.2.0/24. Static Route דרך WAN של R2 (10.0.0.2) שרשום בטופולוגיה."},
{id:135,cat:"טופולוגיה",diff:"קל",type:"topo",q:"לפי הטופולוגיה: מה ה-Default Gateway שיש להגדיר ב-PC3?",topoKey:"two_routers",options:["192.168.1.1","10.0.0.1","192.168.2.1","10.0.0.2"],correct:2,exp:"PC3 ברשת 192.168.2.0/24. שער ברירת מחדל = כתובת ה-LAN של R2 = 192.168.2.1 (רשומה בטופולוגיה)."},
{id:136,cat:"טופולוגיה",diff:"קבוד",type:"topo",q:"לפי הטופולוגיה (10.0.0.1/30 ו-10.0.0.2/30): מה מסכת הרשת של קישור ה-WAN?",topoKey:"two_routers",options:["255.255.255.0 (/24)","255.255.255.252 (/30)","255.255.0.0 (/16)","255.0.0.0 (/8)"],correct:1,exp:"/30 רשום בטופולוגיה. /30 = 255.255.255.252 = 4 כתובות בלבד. אידיאלי ל-Point-to-Point."},
{id:137,cat:"טופולוגיה",diff:"בינוני",type:"topo",q:"לפי הטופולוגיה: איזו פקודה על G0/0.10 ב-R1 כדי לנתב VLAN 10?",topoKey:"roas",options:["switchport mode trunk","encapsulation dot1q 10","vlan 10 name SALES","ip routing"],correct:1,exp:"encapsulation dot1q 10 קושר Sub-Interface ל-VLAN 10 (כפי שמוצג בטופולוגיה)."},
{id:138,cat:"טופולוגיה",diff:"קל",type:"topo",q:"לפי הטופולוגיה: מה ה-Default Gateway של מחשב ב-VLAN 20?",topoKey:"roas",options:["192.168.10.1","192.168.20.1","192.168.10.254","IP של SW1"],correct:1,exp:"VLAN 20 = 192.168.20.0/24. GW = 192.168.20.1 כפי שרשום בטופולוגיה."},
{id:139,cat:"טופולוגיה",diff:"בינוני",type:"topo",q:"לפי הטופולוגיה: למה PC1 לא יכול לקבל DHCP ישירות מהשרת?",topoKey:"dhcp_relay",options:["PC לא תומך DHCP","שרת DHCP ברשת אחרת – Broadcast לא עובר נתבים","SW1 חוסם","פורט 68 סגור"],correct:1,exp:"DHCP Discover = Broadcast. לא עובר נתבים. לכן נדרש ip helper-address על R1."},
{id:140,cat:"טופולוגיה",diff:"בינוני",type:"topo",q:"לפי הטופולוגיה: איזו פקודה על R1 תאפשר ל-PCs לקבל DHCP?",topoKey:"dhcp_relay",options:["ip dhcp pool LAN","ip helper-address 10.1.1.10","router ospf 1","ip route 0.0.0.0 0.0.0.0"],correct:1,exp:"ip helper-address 10.1.1.10 על ממשק R1 לכיוון LAN – מעביר DHCP Broadcast ל-10.1.1.10 הרשום בטופולוגיה."},
{id:141,cat:"טופולוגיה",diff:"בינוני",type:"topo",q:"לפי הטופולוגיה: מה יש להגדיר ב-R1 להשתתפות ב-OSPF Area 0?",topoKey:"ospf_topo",options:["ip route 0.0.0.0 0.0.0.0","router ospf 1 ואז network [IP] [wildcard] area 0","interface ospf 1","ospf enable area 0"],correct:1,exp:"OSPF: router ospf [PID] → network [net] [wildcard] area 0."},
{id:142,cat:"טופולוגיה",diff:"בינוני",type:"topo",q:"לפי הטופולוגיה: איזה כלל ACL יחסום תעבורה מ-LAN-A ל-LAN-B?",topoKey:"acl_topo",options:["access-list 100 permit ip 10.0.1.0 0.0.0.255 10.0.3.0 0.0.0.255","access-list 100 deny ip 10.0.1.0 0.0.0.255 10.0.3.0 0.0.0.255","access-list 10 deny 10.0.1.0 0.0.0.255","access-list 100 deny any any"],correct:1,exp:"Extended ACL: deny ip [src wc] [dst wc]. הכתובות נלקחות מהטופולוגיה: 10.0.1.0/24 ו-10.0.3.0/24."},
{id:143,cat:"טופולוגיה",diff:"קבוד",type:"topo",q:"לפי הטופולוגיה: איזה ACL יאפשר רק HTTP מ-LAN-A ל-Server?",topoKey:"acl_topo",options:["access-list 100 permit ip 10.0.1.0 0.0.0.255 10.0.2.10","access-list 100 permit tcp 10.0.1.0 0.0.0.255 host 10.0.2.10 eq 80","access-list 10 permit 10.0.1.0","access-list 100 permit udp any any eq 80"],correct:1,exp:"TCP + eq 80 = HTTP. כתובת Server = 10.0.2.10 כפי שרשום בטופולוגיה."},
// שאלות טופולוגיה נוספות
{id:539,cat:"טופולוגיה",diff:"בינוני",type:"topo",q:"לפי הטופולוגיה: מה הכתובת של ה-Server ברשת?",topoKey:"simple_lan",options:["192.168.1.1","192.168.1.10","192.168.1.100","192.168.1.255"],correct:2,exp:"לפי הטופולוגיה, ה-Server מוגדר עם הכתובת 192.168.1.100."},
{id:540,cat:"טופולוגיה",diff:"קבוד",type:"topo",q:"לפי הטופולוגיה: לR1 יש ניתוב סטטי ל-192.168.2.0/24. מה ה-Next-Hop שיש לציין?",topoKey:"two_routers",options:["192.168.1.1","192.168.2.1","10.0.0.2","10.0.0.1"],correct:2,exp:"Next-Hop = כתובת ה-WAN של R2 = 10.0.0.2, כפי שרשום בטופולוגיה."},
{id:541,cat:"טופולוגיה",diff:"בינוני",type:"topo",q:"לפי הטופולוגיה: כמה Sub-Interfaces יש ליצור על G0/0 ב-R1?",topoKey:"roas",options:["1","2","3","4"],correct:1,exp:"יש 2 VLANs (10 ו-20) → יש ליצור 2 Sub-Interfaces: G0/0.10 וG0/0.20, כפי שמוצג בטופולוגיה."},
{id:542,cat:"טופולוגיה",diff:"קבוד",type:"topo",q:"לפי הטופולוגיה: מה ה-Wildcard mask לפרסום רשת 192.168.1.0/24 ב-OSPF ב-R1?",topoKey:"ospf_topo",options:["255.255.255.0","0.0.0.255","0.0.255.255","255.0.0.0"],correct:1,exp:"Wildcard = הופכי של Subnet Mask. /24 → 255.255.255.0 → Wildcard = 0.0.0.255."},


// ── חומרה נוספות (יחידה 4 – שכבה פיזית + יחידה 1) ──
{id:601,cat:"חומרה",diff:"קל",type:"mc",q:"מה ההבדל בין רשת Peer-to-Peer לרשת Client-Server?",options:["אין הבדל","ב-P2P כל עמדה יכולה לשמש שרת ולקוח, ב-Client-Server יש שרת ייעודי","P2P מהירה יותר תמיד","Client-Server זולה יותר"],correct:1,exp:"Peer-to-Peer = כל התקן הוא גם לקוח וגם שרת. Client-Server = שרת ייעודי מספק שירותים ללקוחות. C-S מתאים לרשתות גדולות."},
{id:602,cat:"חומרה",diff:"קל",type:"mc",q:"מה הם End Devices (התקני קצה)?",options:["נתבים ומתגים","מחשבים, טלפונים, מדפסות – התקנים המייצרים או מקבלים נתונים","כבלים ומדיה","ספקי אינטרנט"],correct:1,exp:"End Devices = מקורות ויעדים לתקשורת: מחשבים, טלפונים, מדפסות, שרתים. לעומת Intermediary Devices (נתבים, מתגים)."},
{id:603,cat:"חומרה",diff:"קל",type:"mc",q:"מה כבל UTP?",options:["כבל אופטי","Unshielded Twisted Pair – כבל נחושת מפותל ללא מיגון חיצוני","כבל קואקסיאלי","כבל HDMI"],correct:1,exp:"UTP = Unshielded Twisted Pair. הנפוץ ביותר ב-Ethernet. הפיתול מפחית הפרעות. קיים ב-Cat5e, Cat6, Cat6a."},
{id:604,cat:"חומרה",diff:"בינוני",type:"mc",q:"מה ההבדל בין כבל ישר (Straight-through) לכבל מוצלב (Crossover)?",options:["אין הבדל","ישר לחיבור התקנים שונים (PC-Switch), מוצלב לחיבור התקנים זהים (Switch-Switch)","מוצלב לחיבור PC-Switch","ישר מהיר יותר"],correct:1,exp:"Straight-through = PC→Switch, Switch→Router. Crossover = PC→PC, Switch→Switch. כיום Auto-MDIX מטפל בזה אוטומטית."},
{id:605,cat:"חומרה",diff:"בינוני",type:"mc",q:"מה יתרון כבל אופטי על כבל נחושת?",options:["זול יותר","חסין להפרעות אלקטרומגנטיות, טווח ארוך יותר, רוחב פס גבוה","קל יותר להתקנה","נפוץ יותר בבתים"],correct:1,exp:"כבל אופטי = אור במקום חשמל: חסין ל-EMI, טווח קילומטרים, Gbps רבים. חסרון: יקר ושביר יותר."},
{id:606,cat:"חומרה",diff:"קל",type:"mc",q:"מה Bandwidth (רוחב פס)?",options:["מהירות פיזית של האות","כמות הנתונים המקסימלית שניתן להעביר בפרק זמן (bps)","השהיה בשידור","מספר ההתקנים"],correct:1,exp:"Bandwidth = קיבולת העברת הנתונים. נמדד ב-bps, Mbps, Gbps. שונה מ-Throughput שהוא הביצוע בפועל."},
{id:607,cat:"חומרה",diff:"בינוני",type:"mc",q:"מה ה-Throughput?",options:["מהירות תיאורטית מקסימלית","מהירות העברת נתונים בפועל (תמיד ≤ Bandwidth)","כמות ה-RAM","גודל ה-MTU"],correct:1,exp:"Throughput = Bandwidth בפועל. מושפע מהפרעות, תעבורה, פרוטוקולים, מרחק. תמיד קטן ממה שמבטיחים."},
{id:608,cat:"חומרה",diff:"קל",type:"mc",q:"מה ההבדל בין Topology פיזית ללוגית?",options:["אין הבדל","פיזית = סידור הכבלים בפועל, לוגית = זרימת הנתונים בפועל","פיזית = במחשב, לוגית = בענן","לוגית = מהירה יותר"],correct:1,exp:"Physical Topology = איך ההתקנים מחוברים פיזית. Logical Topology = איך הנתונים זורמים. לדוגמה: Ring פיזי אבל Bus לוגי."},
{id:609,cat:"חומרה",diff:"בינוני",type:"mc",q:"מה STP (כבל) לעומת UTP?",options:["STP מהיר יותר","STP = Shielded Twisted Pair – יש מיגון חיצוני נגד הפרעות, יקר יותר","UTP עם מיגון","אין הבדל"],correct:1,exp:"STP = כבל מפותל עם מיגון פוילי/רשתי. מיועד לסביבות עם הפרעות חזקות. יקר ו'עבה' יותר מ-UTP."},
{id:610,cat:"חומרה",diff:"קל",type:"mc",q:"מה Intermediary Devices?",options:["מחשבי משתמש","נתבים, מתגים, AP – התקנים המעבירים נתונים בין End Devices","כבלים","שרתי DNS"],correct:1,exp:"Intermediary Devices = רכיבי הרשת המעבירים נתונים: Routers, Switches, Access Points, Firewalls. לא מייצרים נתונים בעצמם."},

// ── רשתות ו-OSI נוספות (יחידה 3, 6, 7) ──
{id:611,cat:"רשתות ו-OSI",diff:"קל",type:"mc",q:"מה PDU?",options:["פרוטוקול רשת","Protocol Data Unit – שם יחידת המידע בכל שכבת OSI","כתובת IP","מסגרת Ethernet"],correct:1,exp:"PDU = Protocol Data Unit. שם לכל שכבה: Layer 4=Segment, Layer 3=Packet, Layer 2=Frame, Layer 1=Bit."},
{id:612,cat:"רשתות ו-OSI",diff:"בינוני",type:"mc",q:"מה Encapsulation (כימוס)?",options:["הצפנת הנתונים","הוספת Header/Trailer לנתונים בכל שכבה בדרך למטה","הסרת Header בשכבה העליונה","פיצול ל-Segments"],correct:1,exp:"Encapsulation = כל שכבה מוסיפה Header (ולפעמים Trailer) לנתונים. בצד המקבל: De-encapsulation מסיר אותם."},
{id:613,cat:"רשתות ו-OSI",diff:"קל",type:"mc",q:"מה ה-Header של Ethernet Frame מכיל?",options:["כתובות IP","כתובות MAC מקור ויעד + סוג הפרוטוקול","רק כתובת יעד","מספרי פורטים"],correct:1,exp:"Ethernet Frame Header = Destination MAC + Source MAC + EtherType (IPv4=0x0800, ARP=0x0806). Trailer = FCS לבדיקת שגיאות."},
{id:614,cat:"רשתות ו-OSI",diff:"קל",type:"mc",q:"מה ה-Trailer של Ethernet Frame?",options:["כתובת יעד","FCS – Frame Check Sequence לזיהוי שגיאות בשידור","TTL","מספר רצף"],correct:1,exp:"FCS = Frame Check Sequence. שדה של 4 בייטים בסוף Frame לבדיקת תקינות. מחושב ב-CRC. Frame פגום נמחק."},
{id:615,cat:"רשתות ו-OSI",diff:"בינוני",type:"mc",q:"מה תפקיד שכבת Session (שכבה 5) ב-OSI?",options:["הצפנה","ניהול, פתיחה, שמירה וסגירה של 'שיחות' בין יישומים","העברת Packets","כתובות IP"],correct:1,exp:"Session Layer = ניהול Sessions: פתיחה, תחזוקה, סגירה. בפועל, ב-TCP/IP השכבות 5-7 מאוחדות בשכבת Application."},
{id:616,cat:"רשתות ו-OSI",diff:"קל",type:"mc",q:"מה ההבדל בין LAN ל-WAN בהקשר של רשת בית?",options:["LAN = האינטרנט, WAN = הבית","LAN = הרשת הפנימית בבית, WAN = חיבור לאינטרנט דרך ISP","זהים","WAN מהיר יותר תמיד"],correct:1,exp:"ב-Router ביתי: LAN = צד הרשת הפנימית (הבית), WAN = הממשק מול ספק האינטרנט (ISP)."},
{id:617,cat:"רשתות ו-OSI",diff:"בינוני",type:"mc",q:"מה Segmentation (חלוקה לסגמנטים) ומה יתרונותיה?",options:["מחיקת נתונים","חלוקת נתונים גדולים לחתיכות קטנות לשידור יעיל ומקבילי","איחוד נתונים","הצפנה"],correct:1,exp:"Segmentation = פיצול הודעה לחתיכות קטנות. יתרונות: (1) מקביליות - חתיכות שונות בנתיבים שונים, (2) שגיאה = שליחה מחדש של חתיכה בלבד."},
{id:618,cat:"רשתות ו-OSI",diff:"קל",type:"mc",q:"מה שכבת Presentation (שכבה 6) ב-OSI?",options:["ניתוב","הצגה, פורמט, קידוד והצפנת הנתונים","ניהול Sessions","גישה למדיה"],correct:1,exp:"Presentation Layer = פורמט ותרגום הנתונים: הצפנה/פענוח, דחיסה, המרת פורמטים (JPEG, ASCII). ב-TCP/IP מאוחד ב-Application."},
{id:619,cat:"רשתות ו-OSI",diff:"בינוני",type:"mc",q:"מה CSMA/CD ב-Ethernet?",options:["שיטת הצפנה","Carrier Sense Multiple Access/Collision Detection – מנגנון גישה למדיה ב-Half Duplex Ethernet","פרוטוקול ניתוב","שיטת VLAN"],correct:1,exp:"CSMA/CD: (1) Carrier Sense – בדוק אם הקו פנוי, (2) Multiple Access – כולם יכולים לשלוח, (3) Collision Detection – זהה התנגשויות ושלח Jam Signal."},
{id:620,cat:"רשתות ו-OSI",diff:"קל",type:"mc",q:"מה FTP ומה מספרי הפורטים שלו?",options:["פרוטוקול מייל","File Transfer Protocol – פורט 21 (שליטה) ופורט 20 (נתונים)","פרוטוקול DNS","פרוטוקול DHCP"],correct:1,exp:"FTP = File Transfer Protocol. פורט 21 = Control Connection. פורט 20 = Data Connection (במצב Active). TCP."},

// ── IPv4 נוספות (יחידה 11) ──
{id:621,cat:"IPv4 ו-Subnetting",diff:"קל",type:"mc",q:"מה חלוקת Class A,B,C הישנה?",options:["לפי MAC Address","Class A: /8 (1-126), Class B: /16 (128-191), Class C: /24 (192-223)","Class A לבתים, Class C לארגונים","Class B הגדולה ביותר"],correct:1,exp:"Class A: 1.0.0.0-126.0.0.0 /8. Class B: 128.0.0.0-191.255.0.0 /16. Class C: 192.0.0.0-223.255.255.0 /24. כיום משתמשים ב-CIDR."},
{id:622,cat:"IPv4 ו-Subnetting",diff:"בינוני",type:"mc",q:"מה Anding ולמה משתמשים בו?",options:["פעולה בינארית שמוסיפה","AND בינארי בין IP לבין Subnet Mask כדי לקבוע את כתובת הרשת","הצפנת IP","חישוב Broadcast"],correct:1,exp:"AND בינארי: 1 AND 1 = 1, כל השאר = 0. IP AND Mask = Network ID. לדוגמה: 192.168.1.10 AND 255.255.255.0 = 192.168.1.0"},
{id:623,cat:"IPv4 ו-Subnetting",diff:"קל",type:"mc",q:"מה כתובת Unicast?",options:["לכולם","כתובת ייחודית של התקן בודד – תעבורה אחד לאחד","לקבוצה","Broadcast"],correct:1,exp:"Unicast = כתובת ייחודית. חבילה נשלחת לנמען אחד בלבד. רוב התעבורה ברשת היא Unicast."},
{id:624,cat:"IPv4 ו-Subnetting",diff:"קל",type:"mc",q:"מה כתובת Broadcast ולאיזה טווח היא שייכת?",options:["כתובת של נתב","255.255.255.255 = Limited Broadcast לכל הרשת, או .255 ב-/24 = Directed Broadcast","כתובת Multicast","כתובת Loopback"],correct:1,exp:"255.255.255.255 = Limited Broadcast (לא עובר נתבים). כתובת הגבוהה ברשת = Directed Broadcast לאותה רשת בלבד."},
{id:625,cat:"IPv4 ו-Subnetting",diff:"בינוני",type:"mc",q:"מה כתובות Multicast ב-IPv4?",options:["224.0.0.0 – 239.255.255.255","1.0.0.0 – 126.255.255.255","192.168.0.0 – 192.168.255.255","127.0.0.0 – 127.255.255.255"],correct:0,exp:"Multicast IPv4 = 224.0.0.0/4. לדוגמה: 224.0.0.5 = All OSPF Routers, 224.0.0.1 = All Hosts. שליחה לקבוצת מנויים."},
{id:626,cat:"IPv4 ו-Subnetting",diff:"בינוני",type:"mc",q:"מה כתובות פרטיות (RFC 1918)?",options:["1.0.0.0/8","10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16 – לא מנותבות באינטרנט","100.0.0.0/8","169.254.0.0/16"],correct:1,exp:"RFC 1918: 10.0.0.0/8, 172.16.0.0-172.31.255.255/12, 192.168.0.0/16. לשימוש פנימי בלבד. NAT ממיר לציבורי."},
{id:627,cat:"IPv4 ו-Subnetting",diff:"קל",type:"mc",q:"מה Subnet Mask (מסכת תת-רשת)?",options:["כתובת IP","ערך 32-ביט שמפריד בין חלק הרשת לחלק המארח בכתובת IP","שם המחשב","כתובת שער ברירת מחדל"],correct:1,exp:"Subnet Mask = ביטים דלוקים = חלק רשת, ביטים כבויים = חלק מארח. /24 = 255.255.255.0. חיוני לקביעת Network ID."},
{id:628,cat:"IPv4 ו-Subnetting",diff:"בינוני",type:"mc",q:"מה ה-Prefix Length (/24) ותפקידו?",options:["מהירות הרשת","מספר ביטי הרשת ב-Subnet Mask – /24 = 24 ביטים דלוקים","מספר ההתקנים","קוד צבע"],correct:1,exp:"Prefix Length = CIDR notation. /24 = 24 ביטי רשת → 8 ביטי מארח → 2^8=256 כתובות, 254 שמישות."},
{id:629,cat:"IPv4 ו-Subnetting",diff:"קבוד",type:"mc",q:"ב-Subnetting: רשת 192.168.5.0/24 חולקה ל-/26. מה כתובת ה-Broadcast של תת-רשת ראשונה?",options:["192.168.5.63","192.168.5.255","192.168.5.127","192.168.5.64"],correct:0,exp:"/26 = בלוקים של 64. תת-רשת ראשונה: 192.168.5.0–192.168.5.63. Broadcast = 192.168.5.63."},
{id:630,cat:"IPv4 ו-Subnetting",diff:"קבוד",type:"mc",q:"מה מספר הביטים הבינאריים בכתובת IPv4?",options:["16","24","32","64"],correct:2,exp:"IPv4 = 32 ביטים, מחולקים ל-4 אוקטטות × 8 ביטים. כל אוקטטה = 0-255. הבסיס לכל חישוב Subnetting."},

// ── IPv6 נוספות (יחידה 8, 11) ──
{id:631,cat:"IPv6",diff:"קל",type:"mc",q:"מדוע נוצר IPv6?",options:["מהירות גבוהה יותר","מחסור בכתובות IPv4 – IPv4 מאפשר 4.3 מיליארד כתובות בלבד","אבטחה טובה יותר בלבד","לתמיכה ב-Wi-Fi"],correct:1,exp:"IPv4 = ~4.3 מיליארד כתובות – אזלו. IPv6 = 2^128 כתובות. גם אבטחה (IPsec מובנה), ניתוב יעיל יותר, SLAAC."},
{id:632,cat:"IPv6",diff:"קל",type:"mc",q:"כיצד מקצרים כתובת IPv6?",options:["לא ניתן לקצר","מוחקים אפסים מובילים, ומחליפים קבוצות אפסים רצופות ב-:: (פעם אחת)","מוחקים את 4 הספרות האחרונות","מחליפים הכל ב-/64"],correct:1,exp:"קיצור IPv6: (1) מחיקת אפסים מובילים: 0042 → 42. (2) :: מחליף קבוצות אפסים רצופות פעם אחת בלבד."},
{id:633,cat:"IPv6",diff:"בינוני",type:"mc",q:"מה SLAAC ב-IPv6?",options:["פרוטוקול ניתוב","Stateless Address Autoconfiguration – מכשיר מקצה לעצמו כתובת מקידומת הנתב","הצפנה","Multicast"],correct:1,exp:"SLAAC: (1) מכשיר שולח Router Solicitation ל-FF02::2, (2) נתב מחזיר Router Advertisement עם הקידומת, (3) מכשיר בונה כתובת (קידומת + EUI-64)."},
{id:634,cat:"IPv6",diff:"בינוני",type:"mc",q:"מה ה-Link-Local Address ולמה הוא נדרש?",options:["כתובת גלובלית","FE80::/10 – כתובת לתקשורת מקומית בלבד, נדרשת להפעלת NDP ו-OSPF","כתובת Loopback","כתובת Multicast"],correct:1,exp:"Link-Local = FE80::/10. לכל ממשק IPv6 יש כתובת Link-Local אוטומטית. נדרשת ל-NDP (=ARP ב-IPv6), Routing Protocols."},
{id:635,cat:"IPv6",diff:"קל",type:"mc",q:"מה ה-Header Size של IPv6 לעומת IPv4?",options:["IPv6 קטן יותר","IPv6 = 40 בייטים קבוע, IPv4 = 20-60 בייטים","זהים","IPv4 = 40 בייטים"],correct:1,exp:"IPv6 Header = 40 בייטים קבוע (פשוט יותר). IPv4 Header = 20-60 בייטים (גמיש). IPv6 הסיר שדות מיותרים כמו Checksum ו-Fragmentation."},
{id:636,cat:"IPv6",diff:"בינוני",type:"mc",q:"מה ICMPv6?",options:["גרסה ישנה","גרסת ICMP ל-IPv6 – כולל גם NDP (Neighbor Discovery)","פרוטוקול ניתוב","שכבת Transport"],correct:1,exp:"ICMPv6 = ICMP ל-IPv6. כולל: Error Messages + NDP (Neighbor Discovery Protocol = ARP + Router Discovery ב-IPv6)."},
{id:637,cat:"IPv6",diff:"קל",type:"mc",q:"מה מרחב הכתובות של IPv6?",options:["2^32","2^64","2^128","2^256"],correct:2,exp:"IPv6 = 128 ביטים = 2^128 ≈ 3.4×10^38 כתובות. מספיק לכל אטום על פני כדור הארץ לקבל כתובות."},
{id:638,cat:"IPv6",diff:"בינוני",type:"mc",q:"מה ההבדל בין IPv6 Header ל-IPv4 Header?",options:["זהים","IPv6 הסיר שדות מורכבים: אין Checksum, אין Fragment fields, Header גדול קבוע (40B)","IPv4 פשוט יותר","IPv6 מוסיף שדות אבטחה"],correct:1,exp:"IPv6 הסיר: Header Checksum, Fragmentation fields, IHL. הוסיף: Flow Label. תוצאה: עיבוד מהיר יותר בנתבים."},
{id:639,cat:"IPv6",diff:"קבוד",type:"mc",q:"מה הפתרון לתאימות IPv4-IPv6?",options:["אי אפשר","Dual Stack (הפעלת שניהם), Tunneling (עטיפת IPv6 ב-IPv4), NAT64","שדרוג חובה","פשוט להחליף"],correct:1,exp:"מנגנוני מעבר: (1) Dual Stack = מכשיר תומך גם IPv4 וגם IPv6 בו-זמנית. (2) Tunneling = IPv6 בתוך IPv4. (3) NAT64 = תרגום."},
{id:640,cat:"IPv6",diff:"קל",type:"mc",q:"מה ה-Global Unicast Address ב-IPv6?",options:["כתובת פרטית","כתובות ניתנות לניתוב באינטרנט, מתחילות ב-2000::/3","כתובת Link-Local","כתובת Multicast"],correct:1,exp:"Global Unicast = 2000::/3 (כתובות המתחילות ב-2 או 3). מקבילות לכתובות ציבוריות ב-IPv4. מנותבות באינטרנט."},

// ── מתגים ו-VLAN נוספות (יחידה 16, 17, 20) ──
{id:641,cat:"מתגים ו-VLAN",diff:"קל",type:"mc",q:"מה Collision Domain?",options:["תחום שידור","תחום בו התנגשויות אפשריות – כל פורט מתג = תחום התנגשות נפרד","תחום הצפנה","VLAN"],correct:1,exp:"Collision Domain = תחום בו שתי עברת במקביל יגרמו להתנגשות. כל פורט מתג = תחום נפרד. Hub = תחום אחד לכולם."},
{id:642,cat:"מתגים ו-VLAN",diff:"קל",type:"mc",q:"מה Broadcast Domain?",options:["תחום התנגשות","תחום שבו Broadcast Frame מגיע לכולם – מתגים לא מחלקים אותו, נתבים כן","תחום VLAN בלבד","תחום IPv6"],correct:1,exp:"Broadcast Domain = כל ההתקנים שמקבלים Broadcast. מתג לא מחלק Broadcast Domain – הוא מציף. נתב וVLAN מחלקים."},
{id:643,cat:"מתגים ו-VLAN",diff:"בינוני",type:"mc",q:"מה יתרונות VLAN?",options:["עלות נמוכה בלבד","אבטחה (בידוד תעבורה), ביצועים (Broadcast Domains קטנים), גמישות (מיקום לוגי לא פיזי)","מהירות גבוהה יותר בלבד","אין יתרונות"],correct:1,exp:"VLAN יתרונות: (1) אבטחה – בידוד מחלקות, (2) ביצועים – Broadcast Domain קטן, (3) גמישות – שינוי VLAN ≠ שינוי מיקום פיזי."},
{id:644,cat:"מתגים ו-VLAN",diff:"קל",type:"mc",q:"מה VLAN ברירת מחדל (Default VLAN) ב-Cisco?",options:["VLAN 0","VLAN 1 – כל הפורטים שייכים אליו כברירת מחדל","VLAN 100","VLAN 999"],correct:1,exp:"VLAN 1 = Default VLAN. כל פורט חדש שייך אליו. לא ניתן למחוק אותו. מומלץ שלא להשתמש בו לתעבורה."},
{id:645,cat:"מתגים ו-VLAN",diff:"בינוני",type:"mc",q:"מה Management VLAN?",options:["VLAN לתעבורה רגילה","VLAN ייחודי לניהול מתג (SSH/Telnet/SNMP) – מופרד מתעבורת המשתמשים","VLAN 1 בלבד","VLAN לגיבוי"],correct:1,exp:"Management VLAN = VLAN ייחודי לגישת ניהול למתג. מומלץ ליצור VLAN נפרד (לא 1) לניהול, כדי לבודד תעבורת ניהול."},
{id:648,cat:"מתגים ו-VLAN",diff:"קבוד",type:"mc",q:"מה תהליך הלמידה וההעברה של מתג?",options:["המתג מציף תמיד","למד: מקשר MAC מקור לפורט. העברה: מצא MAC יעד בטבלה → שלח. לא מצא → הצף לכולם","המתג לא לומד כלום","שולח תמיד לנתב"],correct:1,exp:"Learning: מתג רושם MAC מקור + פורט. Forwarding: אם MAC יעד ידוע → שלח לפורט ספציפי. אם לא ידוע → Flood (חוץ מפורט המקור)."},
{id:649,cat:"מתגים ו-VLAN",diff:"קל",type:"mc",q:"מה הפקודה ל-show VLAN במתג?",options:["show ip route","show vlan brief","show interfaces","show mac address-table"],correct:1,exp:"show vlan brief = רשימת VLANs, שמות, סטטוס ופורטים משויכים. show vlan = מידע מפורט."},
{id:650,cat:"מתגים ו-VLAN",diff:"בינוני",type:"mc",q:"מה הפקודות לאבטחת פורטים לא בשימוש במתג?",options:["delete port","interface range fa0/1-24 → shutdown","no shutdown all","disable unused"],correct:1,exp:"כיבוי פורטים לא בשימוש: interface range fa0/x-y → shutdown. גם: switchport mode access + שיוך ל-VLAN לא מנותב (למניעת VLAN hopping)."},

// ── ניתוב ו-OSPF נוספות (יחידות 23, 24, 25) ──
{id:651,cat:"ניתוב ו-OSPF",diff:"קל",type:"mc",q:"מה Route Source בטבלת הניתוב?",options:["כתובת המקור","האות בתחילת הנתיב: C=Connected, S=Static, O=OSPF, R=RIP","מהירות הנתיב","כתובת הנתב"],correct:1,exp:"Route Source: C=Connected (ישירות), L=Local, S=Static, O=OSPF, R=RIP, D=EIGRP, B=BGP. show ip route מציג זאת."},
{id:652,cat:"ניתוב ו-OSPF",diff:"בינוני",type:"mc",q:"מה ההבדל בין Next-Hop Route לבין Directly Connected Static Route?",options:["זהים","Next-Hop מציין IP של נתב הבא. Directly Connected מציין את הממשק היוצא בלבד","Next-Hop מהיר יותר","Directly Connected ל-Default Route בלבד"],correct:1,exp:"ip route 10.0.0.0 255.0.0.0 192.168.1.2 = Next-Hop. ip route 10.0.0.0 255.0.0.0 g0/1 = Directly Connected. שתיהן תקינות."},
{id:653,cat:"ניתוב ו-OSPF",diff:"קבוד",type:"mc",q:"מה Router ID ב-OSPF ולפי מה הוא נבחר?",options:["כתובת ה-LAN","מזהה ייחודי: (1) ידני, (2) כתובת Loopback גבוהה, (3) כתובת ממשק פעיל גבוהה","כתובת ה-WAN","כתובת ה-Default Gateway"],correct:1,exp:"Router ID: עדיפות: (1) router-id ידנית, (2) כתובת Loopback הגבוהה ביותר, (3) כתובת ממשק פעיל הגבוהה ביותר."},
{id:654,cat:"ניתוב ו-OSPF",diff:"קבוד",type:"mc",q:"מה ה-DR/BDR Election ב-OSPF ולפי מה נבחר?",options:["לפי מהירות","DR נבחר: (1) הגבוה ב-Priority (ברירת מחדל 1), (2) הגבוה ב-Router ID. Priority 0 = לא מועמד","לפי כתובת MAC","DR אינו נבחר – מוגדר ידנית תמיד"],correct:1,exp:"DR Election ברשתות Broadcast (Ethernet): Priority גבוה → DR. Priority שווה → Router ID גבוה → DR. Priority 0 = לא מועמד."},
{id:655,cat:"ניתוב ו-OSPF",diff:"בינוני",type:"mc",q:"מה show ip ospf neighbor מציגה?",options:["טבלת ניתוב","רשימת שכני OSPF: Neighbor ID, State (FULL/2WAY), Interface, Dead Time","הגדרות OSPF","ממשקים"],correct:1,exp:"show ip ospf neighbor: State FULL = Neighborship תקין (ו-DR). 2WAY = לא DR/BDR אך שכן. INIT/DOWN = בעיה."},
{id:656,cat:"ניתוב ו-OSPF",diff:"קל",type:"mc",q:"מה ה-show ip route מציגה?",options:["טבלת MAC","כל הנתיבים: Connected (C), Static (S), OSPF (O), Default (S*)","טבלת ARP בלבד","ממשקים בלבד"],correct:1,exp:"show ip route = טבלת הניתוב. C=Connected, L=Local, S=Static, O=OSPF, R=RIP. גם AD/Metric ו-Next-Hop/Exit-Interface."},
{id:657,cat:"ניתוב ו-OSPF",diff:"בינוני",type:"mc",q:"מה Wildcard Mask ב-OSPF network command?",options:["זהה ל-Subnet Mask","ההופכי של Subnet Mask: /24 → 0.0.0.255, /30 → 0.0.0.3","Subnet Mask מלא","תמיד 0.0.0.0"],correct:1,exp:"Wildcard = NOT(Subnet Mask). /24 = 255.255.255.0 → Wildcard 0.0.0.255. /30 = 255.255.255.252 → Wildcard 0.0.0.3."},
{id:658,cat:"ניתוב ו-OSPF",diff:"קבוד",type:"mc",q:"מה Host Route (נתיב לקוח) ב-IPv4?",options:["נתיב ל-Default Gateway","נתיב ספציפי ל-IP בודד (/32) – מותקן אוטומטית עבור כתובות ממשקי הנתב","נתיב כללי","Static Route בלבד"],correct:1,exp:"Host Route = /32. מותקן אוטומטית בטבלת הניתוב עבור כל IP מוגדר על ממשקי הנתב עצמו (L = Local)."},
{id:659,cat:"ניתוב ו-OSPF",diff:"בינוני",type:"mc",q:"מה ה-show ip protocols מציגה ב-OSPF?",options:["ממשקים","Process ID, Router ID, Networks מוגדרים, שכנים, Timers, Administrative Distance","שכנים בלבד","טבלת ניתוב"],correct:1,exp:"show ip protocols: Routing Protocol (OSPF), Process ID, Router ID, Networks, Passive Interfaces, Distance (110/0)."},
{id:660,cat:"ניתוב ו-OSPF",diff:"קבוד",type:"mc",q:"מה point-to-point לעומת broadcast ב-OSPF Network Type?",options:["זהים","P2P: אין DR/BDR, Broadcast (Ethernet): יש DR/BDR Election","Broadcast מהיר יותר","P2P רק לכבלים אופטיים"],correct:1,exp:"OSPF Network Types: Point-to-Point (Serial links) = אין DR/BDR. Broadcast (Ethernet) = DR/BDR נבחרים. משפיע על Adjacency."},

// ── שירותי רשת נוספות (יחידה 14, 19) ──
{id:661,cat:"שירותי רשת",diff:"קל",type:"mc",q:"מה HTTPS ומה פורטו?",options:["HTTP ישן","HTTP מוצפן ב-SSL/TLS – פורט 443","פרוטוקול FTP","פורט 80 עם הצפנה"],correct:1,exp:"HTTPS = HTTP Secure. מוצפן ב-TLS/SSL. פורט 443. מגן על תעבורת Web. כיום דרישת תקן לכל אתר."},
{id:662,cat:"שירותי רשת",diff:"קל",type:"mc",q:"מה פורט SSH?",options:["23","22","80","443"],correct:1,exp:"SSH = פורט 22 TCP. גרסה מאובטחת של Telnet (פורט 23). מצפין את כל התקשורת. חובה לניהול מאובטח."},
{id:663,cat:"שירותי רשת",diff:"בינוני",type:"mc",q:"מה ה-DNS Hierarchy (היררכיה)?",options:["שרת אחד בלבד","Root DNS → TLD (.com/.il) → Authoritative DNS של הדומיין","שרת DNS מקומי בלבד","מבנה שטוח"],correct:1,exp:"DNS Hierarchy: Root Servers → TLD Servers (.com, .il) → Authoritative Servers (ns1.example.com). Recursive Resolver = שרת DNS המקומי."},
{id:664,cat:"שירותי רשת",diff:"קל",type:"mc",q:"מה SMTP ומה פורטו?",options:["לקבלת מייל","Simple Mail Transfer Protocol – שליחת מייל, פורט 25 (ו-587 עם TLS)","גלישה באינטרנט","FTP מאובטח"],correct:1,exp:"SMTP = Simple Mail Transfer Protocol. פורט 25 (Server-to-Server) / 587 (Client-to-Server). TCP. לשליחה בלבד."},
{id:665,cat:"שירותי רשת",diff:"בינוני",type:"mc",q:"מה ההבדל בין POP3 ל-IMAP?",options:["זהים","POP3 (110) = מוריד ומוחק מהשרת. IMAP (143) = מסנכרן ומשאיר בשרת","POP3 לנייד","IMAP ישן יותר"],correct:1,exp:"POP3 (פורט 110) = מוריד ומוחק. IMAP (פורט 143) = מסנכרן, משאיר בשרת, מתאים למספר מכשירים. TCP שניהם."},
{id:666,cat:"שירותי רשת",diff:"קל",type:"mc",q:"מה TFTP ומה פורטו?",options:["FTP מאובטח","Trivial FTP – פשוט ללא אימות, UDP פורט 69","פרוטוקול מייל","DNS"],correct:1,exp:"TFTP = Trivial File Transfer Protocol. UDP פורט 69. פשוט מאוד, ללא אימות, ללא ספרייה. משמש לטעינת IOS."},
{id:667,cat:"שירותי רשת",diff:"בינוני",type:"mc",q:"מה FTP Active מול FTP Passive?",options:["זהים","Active: שרת פותח Data Connection מ-20 ללקוח. Passive: לקוח פותח שניהם – ידידותי ל-Firewall","Passive מהיר יותר","Active מאובטח יותר"],correct:1,exp:"FTP Active: Control=21, Data השרת מתחבר ל-Port אקראי של הלקוח מ-20 → בעיה עם Firewall. Passive: הלקוח פותח גם Data Connection."},
{id:668,cat:"שירותי רשת",diff:"קל",type:"mc",q:"מה NSLOOKUP?",options:["פקודת ניתוב","כלי בדיקת DNS – שואל שרת DNS על רשומות (A, MX, NS)","פקודת Ping","כלי לבדיקת DHCP"],correct:1,exp:"nslookup = כלי שורת פקודה לשאילת שרת DNS. nslookup google.com יחזיר כתובת IP. משמש לפתרון תקלות DNS."},
{id:669,cat:"שירותי רשת",diff:"בינוני",type:"mc",q:"מה DHCP Relay ולמה נדרש?",options:["שרת DHCP","מאפשר ל-PCs לקבל DHCP מ שרת ברשת אחרת – פקודת ip helper-address","פרוטוקול Routing","גיבוי DHCP"],correct:1,exp:"DHCP Relay = DHCP Discover הוא Broadcast ולא עובר נתבים. ip helper-address [DHCP-server] על ממשק R1 הפונה ל-LAN → ממיר ל-Unicast."},
{id:670,cat:"שירותי רשת",diff:"קבוד",type:"mc",q:"מה ה-ip dhcp excluded-address?",options:["מחיקת DHCP Pool","מחריג כתובות מה-Pool כדי שלא יוקצו דינמית (לנתבים, מדפסות וכו')","הגדרת DNS","הגדרת שער"],correct:1,exp:"ip dhcp excluded-address [start] [end] = מחריג כתובות מה-Pool DHCP. חובה לפני ip dhcp pool. לדוגמה: excluded-address 192.168.1.1 192.168.1.10"},

// ── ACL ואבטחה נוספות (יחידה 20, 26) ──
{id:671,cat:"ACL ואבטחה",diff:"קל",type:"mc",q:"מה כיוון Inbound ו-Outbound ב-ACL?",options:["אין הבדל","Inbound = ACL בודק תעבורה הנכנסת לממשק. Outbound = ACL בודק תעבורה היוצאת","Inbound = LAN, Outbound = WAN","Outbound = מהיר יותר"],correct:1,exp:"ACL מוחל על ממשק עם כיוון: ip access-group [ACL-num] in/out. in = בודק לפני Routing. out = בודק אחרי Routing."},
{id:672,cat:"ACL ואבטחה",diff:"בינוני",type:"mc",q:"מה Wildcard Mask ב-ACL?",options:["זהה ל-Subnet Mask","ההופכי של Subnet Mask – 0 = ביט חייב להתאים, 1 = ביט מתעלם","Subnet Mask רגיל","תמיד 255.255.255.255"],correct:1,exp:"Wildcard ב-ACL: 0 = חייב להתאים. 1 = מתעלם. 0.0.0.0 = host ספציפי (=keyword 'host'). 255.255.255.255 = כל כתובת (=keyword 'any')."},
{id:674,cat:"ACL ואבטחה",diff:"קבוד",type:"mc",q:"מה ACL לאבטחת VTY Lines?",options:["access-group על ממשק","access-class על Line VTY – מגביל מי יכול ל-SSH/Telnet לנתב","ip access-group","enable secret"],correct:1,exp:"VTY Security: line vty 0 4 → access-class [ACL] in. ACL מגדיר מי מורשה להתחבר. שונה מ-ip access-group שעל ממשקים."},
{id:675,cat:"ACL ואבטחה",diff:"בינוני",type:"mc",q:"מה Port Security Violation modes?",options:["On/Off בלבד","Shutdown (כבה פורט), Restrict (חסום + Log), Protect (חסום בשקט)","Block/Allow","Enable/Disable"],correct:1,exp:"Port Security Violation: Shutdown = err-disabled, שולח log. Restrict = חוסם MACs חריגים, שולח log. Protect = חוסם בשקט ללא log."},
{id:676,cat:"ACL ואבטחה",diff:"קל",type:"mc",q:"מה הפקודה לאימות הגדרות Port Security?",options:["show ip route","show port-security interface [if]","show vlan brief","show mac address-table"],correct:1,exp:"show port-security interface [fa0/1] = מציגה: מצב הפורט, מקסימום MACs, MAC נוכחי, Violation mode, מספר הפרות."},
{id:677,cat:"ACL ואבטחה",diff:"בינוני",type:"mc",q:"מה כלל אחד לממשק אחד לכיוון אחד ב-ACL?",options:["ניתן להחיל כמה ACLs","לכל ממשק ניתן להחיל רק ACL אחד לכל כיוון (in) ו-ACL אחד (out) לכל פרוטוקול IP","ACL מוחל על VLAN בלבד","ACL מוחל על נתב בלבד"],correct:1,exp:"כלל בסיסי: Interface + Direction + Protocol = ACL אחד בלבד. G0/0 in IPv4 = ACL אחד בלבד. ניסיון להחיל שני ACLs יחליף את הקיים."},
{id:678,cat:"ACL ואבטחה",diff:"בינוני",type:"mc",q:"מה show ip access-lists מציגה?",options:["טבלת ניתוב IP של הנתב","כל ה-ACLs המוגדרים + סטטיסטיקות כמה חבילות התאימו לכל כלל","רשימת ממשקים פעילים","טבלת MAC Address של הנתב"],correct:1,exp:"show ip access-lists = כל ה-ACLs + מספר ה-matches לכל ACE. שימושי לבדיקה שה-ACL פועל נכון."},
{id:680,cat:"ACL ואבטחה",diff:"קבוד",type:"mc",q:"מה NAT סטטי לעומת PAT?",options:["זהים לחלוטין – שתיהן מתרגמות כתובות","Static NAT = מיפוי 1:1 קבוע. PAT = כתובות פרטיות רבות לכתובת ציבורית אחת עם פורטים שונים","PAT = Static NAT עם הצפנה","Static NAT משמש לנתבי בית, PAT לשרתים"],correct:1,exp:"Static NAT: ip nat inside source static [פרטי] [ציבורי]. PAT: ip nat inside source list [ACL] interface [WAN] overload."},

// ── המרות בינארי, עשרוני, הקסדצימלי ──
{id:700,cat:"IPv4 ו-Subnetting",diff:"קל",type:"mc",q:"מה הערך העשרוני של הבייט הבינארי 11000000?",options:["128 – רק הביט השמאלי ביותר (2^7)","192 – שני הביטים השמאליים: 128+64","255 – כל הביטים דלוקים","224 – שלושה ביטים שמאליים"],correct:1,exp:"11000000 = 1×128 + 1×64 = 192. זו האוקטטה הראשונה של 192.168.x.x",learn:"המרה בינארי→עשרוני:\nערך כל ביט (מימין לשמאל): 1,2,4,8,16,32,64,128\n\n11000000:\n• ביט 7 (128): 1 → 128\n• ביט 6 (64): 1 → 64\n• שאר: 0\n• סכום: 128+64 = 192\n\nדוגמאות חשובות לרשתות:\n10000000 = 128\n11000000 = 192\n11111111 = 255\n11111110 = 254"},
{id:701,cat:"IPv4 ו-Subnetting",diff:"קל",type:"mc",q:"מה הייצוג הבינארי של 255 (כל הביטים דלוקים)?",options:["11110000 – 4 ביטים ימניים כבויים","11111110 – ביט אחד כבוי מימין","11111111 – כל 8 הביטים דלוקים","10101010 – ביטים לסירוגין"],correct:2,exp:"255 = 11111111. כל 8 הביטים דלוקים. 128+64+32+16+8+4+2+1=255",learn:"המרה עשרוני→בינארי לדוגמה:\n255 = 128+64+32+16+8+4+2+1 = 11111111\n254 = 128+64+32+16+8+4+2+0 = 11111110\n128 = 10000000\n192 = 11000000\n\nמסכות נפוצות בבינארי:\n/24: 11111111.11111111.11111111.00000000\n/25: 11111111.11111111.11111111.10000000\n/26: 11111111.11111111.11111111.11000000"},
{id:702,cat:"IPv4 ו-Subnetting",diff:"בינוני",type:"mc",q:"מה הערך העשרוני של 10101100?",options:["164 – שגיאה בחישוב הביטים","172 – 128+32+8+4","160 – רק 128+32","180 – ערך שגוי"],correct:1,exp:"10101100 = 128+32+8+4 = 172. זו האוקטטה הראשונה של 172.16.x.x (Class B פרטי)",learn:"10101100 – חישוב:\n• ביט 7 (128): 1 → 128\n• ביט 6 (64): 0\n• ביט 5 (32): 1 → 32\n• ביט 4 (16): 0\n• ביט 3 (8): 1 → 8\n• ביט 2 (4): 1 → 4\n• ביטים 1,0: 0\n• סכום: 128+32+8+4 = 172"},
{id:703,cat:"IPv4 ו-Subnetting",diff:"בינוני",type:"mc",q:"כמה ביטים דלוקים במסכה /26, ומה ערך האוקטטה הרביעית?",options:["24 ביטים דלוקים, האוקטטה הרביעית = 0","26 ביטים דלוקים, האוקטטה הרביעית = 192 (11000000)","26 ביטים דלוקים, האוקטטה הרביעית = 128 (10000000)","26 ביטים דלוקים, האוקטטה הרביעית = 255"],correct:1,exp:"/26 = 26 ביטים דלוקים. אוקטטה 4: 11000000 = 192. מסכה מלאה: 255.255.255.192",learn:"/26 בינארי:\n11111111.11111111.11111111.11000000\n= 255.255.255.192\n\nאוקטטה 4: 11000000 = 128+64 = 192\n\nרשת /26:\n• 64 כתובות בכל תת-רשת\n• 62 מארחים שמישים\n• בלוקים: .0, .64, .128, .192"},
{id:704,cat:"IPv4 ו-Subnetting",diff:"קל",type:"mc",q:"מה הערך ההקסדצימלי של 192?",options:["0xAC – ערך 172 בהקסדצימלי","0xC0 – 12×16+0=192","0xFF – ערך 255","0x80 – ערך 128"],correct:1,exp:"192 = 12×16 + 0 = C0 בהקסדצימלי. C=12.",learn:"המרה עשרוני→הקסדצימלי:\n192 ÷ 16 = 12 שארית 0 → C0\n\nספרות hex: 0-9, A=10, B=11, C=12, D=13, E=14, F=15\n\nדוגמאות:\n• 255 = FF (15×16+15)\n• 192 = C0 (12×16+0)\n• 172 = AC (10×16+12)\n• 10 = 0A\n\nשימוש ב-MAC Address:\nFF:FF:FF:FF:FF:FF = Broadcast\nכל זוג ספרות = בייט אחד"},
{id:705,cat:"IPv4 ו-Subnetting",diff:"בינוני",type:"mc",q:"מה הערך העשרוני של הקסדצימלי 0xFF?",options:["240 – ערך 11110000 בינארי","254 – ביט אחד כבוי","255 – F=15, FF=15×16+15=255","128 – ביט יחיד"],correct:2,exp:"FF = F×16+F = 15×16+15 = 240+15 = 255",learn:"המרה הקסדצימלי→עשרוני:\nFF = (15×16) + 15 = 240+15 = 255\n\nשיטה:\n1. ספרה שמאלית × 16\n2. + ספרה ימנית\n\nדוגמאות:\n• C0 = 12×16+0 = 192\n• AC = 10×16+12 = 172\n• FF = 15×16+15 = 255\n• 0A = 0×16+10 = 10"},
{id:706,cat:"IPv4 ו-Subnetting",diff:"קבוד",type:"mc",q:"כתובת MAC מוצגת כ-C0:A8:01:01 – מה הערך העשרוני של C0 ו-A8?",options:["C0=128, A8=168 – שגיאה בחישוב","C0=192, A8=168 – C=12→192, A=10,8→168","C0=200, A8=170 – שגיאה","C0=192, A8=160 – שגיאה"],correct:1,exp:"C0 = 12×16+0=192. A8 = 10×16+8=168. כלומר C0:A8:01:01 = 192.168.1.1 ב-hex.",learn:"C0:A8:01:01 = 192.168.1.1\n\nחישוב:\n• C0 = 12×16+0 = 192\n• A8 = 10×16+8 = 168\n• 01 = 0×16+1 = 1\n• 01 = 1\n\nשימושי להבנת Wireshark, שדות Ethernet Frame, ו-IPv6 EUI-64."},

// ── חומרה – תחליפים לשאלות שהוסרו ──
{id:3,cat:"חומרה",diff:"קל",type:"mc",q:"מה הם הרכיבים הפיזיים העיקריים של מחשב שחייבים לתפקד כדי לעלות?",options:["רק מסך ומקלדת – להצגת פלט וקלט","מעבד, זיכרון RAM, לוח אם ואחסון – חיוניים לאתחול","רק כרטיס מסך ורמקולים – לפלט מדיה","כרטיס רשת בלבד – לגישה לרשת"],correct:1,exp:"רכיבי ליבה: מעבד (CPU), זיכרון זמני (RAM), לוח אם לחיבורם, ואחסון (HDD/SSD) למערכת ההפעלה.",learn:"רכיבי מחשב בסיסיים:\n• CPU – מעבד כל פעולה\n• RAM – זיכרון זמני לתוכניות פעילות (נדיף)\n• לוח אם – מחבר את כל הרכיבים\n• אחסון (HDD/SSD) – שמירה קבועה (לא נדיף)\n• PSU – ספק כוח\n• כרטיס מסך, כרטיס רשת – רכיבים משניים"},
{id:4,cat:"חומרה",diff:"קל",type:"mc",q:"מה ההבדל בין זיכרון RAM (נדיף) לדיסק קשיח (לא נדיף)?",options:["RAM גדול יותר תמיד ומהיר פחות","RAM מהיר ומאבד נתונים בכיבוי, דיסק שומר נתונים לצמיתות","דיסק קשיח מהיר יותר מ-RAM","אין הבדל – שניהם שומרים נתונים לצמיתות"],correct:1,exp:"RAM = נדיף, מהיר מאוד, מתאפס בכיבוי. HDD/SSD = לא נדיף, שומר לצמיתות.",learn:"Volatile vs Non-Volatile:\n• RAM (Volatile): מהיר מאוד, אך מאבד תוכן בכיבוי\n  → לתוכניות פעילות, תהליכים, קבצים פתוחים\n• HDD/SSD (Non-Volatile): שומר לצמיתות\n  → מערכת הפעלה, קבצים, תוכניות מותקנות\n• ROM (Non-Volatile): מכיל BIOS/UEFI"},
{id:7,cat:"חומרה",diff:"בינוני",type:"mc",q:"מה ההבדל בין כתובת MAC לכתובת IP?",options:["MAC דינמית ומוקצית על ידי נתב, IP קבועה ביצרן","MAC קבועה ביצרן (שכבה 2), IP לוגית ומוקצית ברשת (שכבה 3)","MAC ו-IP זהות – שניהן 32 ביטים","IP קבועה ביצרן, MAC מוקצית על ידי DHCP"],correct:1,exp:"MAC = כתובת פיזית 48 ביט, מוטבעת ביצרן, שכבה 2. IP = כתובת לוגית 32 ביט, מוקצית ברשת, שכבה 3.",learn:"MAC Address:\n• 48 ביטים = 6 בייטים = 12 ספרות hex\n• מוטבעת בכרטיס הרשת על ידי היצרן\n• OUI (3 בייטים ראשונים) = זיהוי יצרן\n• שכבה 2 – לתקשורת מקומית\n• דוגמה: AA:BB:CC:DD:EE:FF\n\nIP Address:\n• 32 ביטים (IPv4) / 128 ביטים (IPv6)\n• מוקצית על ידי DHCP או ידנית\n• שכבה 3 – לתקשורת בין רשתות"},
];



const MINI_EXAMS = [
  {id:'e1',name:'בחן 1 – יסודות ותקשורת',desc:'OSI, PDU, כימוס, LAN/WAN',ids:[10,11,12,13,14,15,601,602,611,612]},
  {id:'e2',name:'בחן 2 – Subnetting',desc:'חישוב רשתות, Broadcast, CIDR',ids:[20,21,22,24,621,622,623,624,627,629]},
  {id:'e3',name:'בחן 3 – מתגים ו-VLAN',desc:'MAC Table, VLAN, Trunk, STP',ids:[40,41,42,43,44,641,642,643,644,648]},
  {id:'e4',name:'בחן 4 – ניתוב ו-OSPF',desc:'Static, OSPF, DR/BDR, show commands',ids:[50,51,52,53,54,651,653,655,656,657]},
  {id:'e5',name:'בחן 5 – שירותי רשת',desc:'DNS, DHCP, SMTP, FTP, TFTP',ids:[60,61,62,63,64,661,662,664,666,669]},
  {id:'e6',name:'בחן 6 – אבטחה ו-ACL',desc:'ACL, Port Security, NAT, Wildcard',ids:[70,71,72,73,671,672,673,675,677,680]},
  {id:'e7',name:'בחן 7 – CLI בסיסי',desc:'פקודות IOS יסודיות',ids:[100,101,102,103,104,105,106,116,118,119]},
  {id:'e8',name:'בחן 8 – CLI מתקדם',desc:'ROAS, OSPF, DHCP, SSH, ACL',ids:[107,111,112,113,114,115,531,532,535,537]},
  {id:'e9',name:'בחן 9 – טופולוגיות',desc:'קריאה ופתרון תרחישי רשת',ids:[130,131,132,135,136,137,138,139,141,142]},
  {id:'e10',name:'בחן 10 – אינטגרציה',desc:'כל הנושאים יחד',ids:[12,22,41,51,62,71,102,132,137,141]},
];

const CATEGORIES = ["חומרה","רשתות ו-OSI","IPv4 ו-Subnetting","IPv6","מתגים ו-VLAN","ניתוב ו-OSPF","שירותי רשת","ACL ואבטחה","CLI פקודות","טופולוגיה"];
const DIFF_LABELS = {קל:"🟢",בינוני:"🟡",קבוד:"🔴"};
const MARATHON_COUNT = 40;

// Beautiful SVG icons per category
const CAT_META = {
  "חומרה":           { icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="22" height="22"><rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><line x1="9" y1="1" x2="9" y2="4"/><line x1="15" y1="1" x2="15" y2="4"/><line x1="9" y1="20" x2="9" y2="23"/><line x1="15" y1="20" x2="15" y2="23"/><line x1="20" y1="9" x2="23" y2="9"/><line x1="20" y1="14" x2="23" y2="14"/><line x1="1" y1="9" x2="4" y2="9"/><line x1="1" y1="14" x2="4" y2="14"/></svg>, color:"#8b5cf6", bg:"#ede9fe", darkBg:"rgba(139,92,246,0.15)" },
  "רשתות ו-OSI":     { icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="22" height="22"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>, color:"#0ea5e9", bg:"#e0f2fe", darkBg:"rgba(14,165,233,0.15)" },
  "IPv4 ו-Subnetting":{ icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="22" height="22"><rect x="2" y="2" width="9" height="9" rx="1"/><rect x="13" y="2" width="9" height="9" rx="1"/><rect x="2" y="13" width="9" height="9" rx="1"/><rect x="13" y="13" width="9" height="9" rx="1"/></svg>, color:"#10b981", bg:"#d1fae5", darkBg:"rgba(16,185,129,0.15)" },
  "IPv6":             { icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="22" height="22"><circle cx="12" cy="12" r="10"/><path d="M8.56 2.75c4.37 6.03 6.02 9.42 8.03 17.72m2.54-15.38c-3.72 4.35-8.94 5.66-16.88 5.85m19.5 1.9c-3.5-.93-6.63-.82-8.94 0-2.58.92-5.01 2.86-7.44 6.32"/></svg>, color:"#6366f1", bg:"#e0e7ff", darkBg:"rgba(99,102,241,0.15)" },
  "מתגים ו-VLAN":    { icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="22" height="22"><rect x="2" y="8" width="20" height="8" rx="2"/><path d="M6 12h.01M10 12h.01M14 12h.01M18 12h.01"/><path d="M6 8V6M10 8V4M14 8V6M18 8V4"/></svg>, color:"#f59e0b", bg:"#fef3c7", darkBg:"rgba(245,158,11,0.15)" },
  "ניתוב ו-OSPF":    { icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="22" height="22"><circle cx="5" cy="6" r="2"/><circle cx="19" cy="6" r="2"/><circle cx="12" cy="18" r="2"/><path d="M7 6h10M6.5 7.5l4 9M17.5 7.5l-4 9"/></svg>, color:"#ef4444", bg:"#fee2e2", darkBg:"rgba(239,68,68,0.15)" },
  "שירותי רשת":      { icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="22" height="22"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>, color:"#06b6d4", bg:"#cffafe", darkBg:"rgba(6,182,212,0.15)" },
  "ACL ואבטחה":      { icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="22" height="22"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11 14 15 10"/></svg>, color:"#f97316", bg:"#ffedd5", darkBg:"rgba(249,115,22,0.15)" },
  "CLI פקודות":      { icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="22" height="22"><polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/></svg>, color:"#10b981", bg:"#d1fae5", darkBg:"rgba(16,185,129,0.15)" },
  "טופולוגיה":       { icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="22" height="22"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>, color:"#d946ef", bg:"#fae8ff", darkBg:"rgba(217,70,239,0.15)" },
};

export default function App() {
  const [theme, setTheme] = useState('light');
  const [view, setView] = useState('dashboard');
  const [tab, setTab] = useState('topics');
  const [currentQuestions, setCurrentQuestions] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [userInput, setUserInput] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [expandedLearn, setExpandedLearn] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [sessionScore, setSessionScore] = useState({correct:0,total:0});
  const [quizLabel, setQuizLabel] = useState('');
  const [quizIds, setQuizIds] = useState([]);
  const [showReport, setShowReport] = useState(false);
  const [studentName, setStudentName] = useState('');
  const [sessionTime, setSessionTime] = useState(0);   // seconds elapsed
  const [timerActive, setTimerActive] = useState(false);
  const timerRef = useRef(null);
  const [stats, setStats] = useState(()=>{
    try{const s=localStorage.getItem('tik_v5');const b=s?JSON.parse(s):{correct:0,total:0,mistakes:[]};if(!b.catStats)b.catStats={};return b;}
    catch{return{correct:0,total:0,mistakes:[],catStats:{}};}
  });
  useEffect(()=>{try{localStorage.setItem('tik_v5',JSON.stringify(stats));}catch{}},[stats]);

  // Timer effect
  useEffect(()=>{
    if(timerActive){
      timerRef.current = setInterval(()=>setSessionTime(s=>s+1), 1000);
    } else {
      clearInterval(timerRef.current);
    }
    return ()=>clearInterval(timerRef.current);
  },[timerActive]);

  const fmtTime = (s) => {
    const m = Math.floor(s/60), sec = s%60;
    return `${String(m).padStart(2,'0')}:${String(sec).padStart(2,'0')}`;
  };

  const t = T[theme];

  const launchQuiz = (pool, label) => {
    if(!pool||!pool.length){alert('אין שאלות.');return;}
    const shuffled=[...pool].sort(()=>Math.random()-0.5).map(q=>balanceOptionLengths(shuffleOptions(q)));
    setCurrentQuestions(shuffled);
    setQuizIds(shuffled.map(q=>q.id));
    setCurrentIndex(0);setUserInput('');setFeedback(null);
    setSessionScore({correct:0,total:shuffled.length});
    setSessionTime(0);
    setTimerActive(true);
    setQuizLabel(label);setView('quiz');
  };

  const startCat = (cat) => {
    let pool;
    if(cat==='הכל') pool=[...Q_DB].sort(()=>Math.random()-0.5).slice(0,MARATHON_COUNT);
    else if(cat==='חולשות') pool=Q_DB.filter(q=>stats.mistakes.includes(q.id));
    else pool=Q_DB.filter(q=>q.cat===cat);
    if(!pool||!pool.length){alert(cat==='חולשות'?'אין חולשות לתרגל!':'אין שאלות.');return;}
    launchQuiz(pool,cat);
  };

  const handleCheck = () => {
    const q=currentQuestions[currentIndex];if(!q)return;
    let ok=false;
    if(q.type==='mc'||q.type==='topo') ok=parseInt(userInput)===q.correct;
    else ok=checkCLI(userInput,q.ans);
    setFeedback({isCorrect:ok});
    if(ok){
      setSessionScore(s=>({...s,correct:s.correct+1}));
      setStats(p=>{const cs={...(p.catStats||{})};const c=cs[q.cat]||{c:0,t:0};cs[q.cat]={c:c.c+1,t:c.t+1};return{...p,correct:p.correct+1,total:p.total+1,mistakes:p.mistakes.filter(id=>id!==q.id),catStats:cs};});
    } else {
      setStats(p=>{const cs={...(p.catStats||{})};const c=cs[q.cat]||{c:0,t:0};cs[q.cat]={c:c.c,t:c.t+1};return{...p,total:p.total+1,mistakes:[...new Set([...p.mistakes,q.id])],catStats:cs};});
    }
  };

  const handleNext = () => {
    const next=currentIndex+1;
    if(next<currentQuestions.length){setCurrentIndex(next);setFeedback(null);setUserInput('');setExpandedLearn(false);}
    else { setTimerActive(false); setView('report'); }
  };

  const Tb = () => (
    <button onClick={()=>setTheme(th=>th==='dark'?'light':'dark')}
      className={`p-2.5 rounded-2xl border ${t.btn} ${t.border} ${t.text3}`}>
      {theme==='dark'?<Sun size={15}/>:<Moon size={15}/>}
    </button>
  );

  // ── REPORT MODAL (overlay – works from any view) ──────────
  const ReportModal = () => {
    const [step, setStep] = useState('form');
    const [teacherEmail, setTeacherEmail] = useState('');
    const [capturing, setCapturing] = useState(false);
    const [copied, setCopied] = useState(false);
    const reportCardRef = useRef(null);
    if (!showReport) return null;

    const acc = stats.total > 0 ? Math.round((stats.correct / stats.total) * 100) : 0;
    const now = new Date();
    const dateStr = now.toLocaleDateString('he-IL', {day:'2-digit',month:'2-digit',year:'numeric'});
    const timeStr = now.toLocaleTimeString('he-IL', {hour:'2-digit',minute:'2-digit'});
    const catRows = Object.entries(stats.catStats || {})
      .map(([cat,v]) => ({cat, pct: v.t>0?Math.round((v.c/v.t)*100):0, c:v.c, t:v.t}))
      .sort((a,b) => a.pct - b.pct);
    const weakCats = catRows.filter(x => x.t>=2 && x.pct<70).slice(0,4);
    const strongCats = catRows.filter(x => x.t>=2 && x.pct>=70).sort((a,b)=>b.pct-a.pct).slice(0,3);
    const grade = acc>=85?'מצוין ✨':acc>=70?'טוב מאוד 👍':acc>=55?'טוב 📚':'זקוק לשיפור 💪';
    const gradeColor = acc>=85?'#10b981':acc>=70?'#3b82f6':acc>=55?'#f59e0b':'#ef4444';
    const mistakeQs = Q_DB.filter(q => stats.mistakes.includes(q.id)).slice(0, 8);

    const buildEmailText = () => {
      const catSummary = catRows.map(x=>`  ${x.cat}: ${x.pct}% (${x.c}/${x.t})`).join('\n');
      const weakSummary = weakCats.length>0 ? '\n⚠️ לשיפור:\n'+weakCats.map(x=>`  • ${x.cat} – ${x.pct}%`).join('\n') : '';
      const mistakeSummary = mistakeQs.length>0
        ? '\n📝 שאלות שטעה:\n'+mistakeQs.map(q=>`  • [${q.cat}] ${q.q.substring(0,55)}${q.q.length>55?'...':''}`).join('\n')
          +(stats.mistakes.length>8?`\n  ...ועוד ${stats.mistakes.length-8}`:'')
        : '';
      return [
        `לכבוד המורה${teacherEmail.trim()?` ${teacherEmail.trim()}`:''},`,``,
        `מצורף דוח ביצועים של ${studentName||'התלמיד'} ממערכת תקשוב MASTER.`,``,
        `━━━━━━━━━━━━━━━━━━━━━━`,
        `שם: ${studentName||'–'}`,
        `תאריך: ${dateStr}  שעה: ${timeStr}`,``,
        `✅ דיוק: ${acc}% (${grade})`,
        `✅ נכונות: ${stats.correct} / ${stats.total}`,
        `⏱ זמן ביצוע: ${fmtTime(sessionTime)}`,
        `❌ שאלות שטעה: ${stats.mistakes.length}`,``,
        `━━━━━━━━━━━━━━━━━━━━━━`,
        `ביצועים לפי נושא:`,
        catSummary,
        weakSummary,
        mistakeSummary,``,
        `━━━━━━━━━━━━━━━━━━━━━━`,
        `תקשוב MASTER – בגרות 791381 | ${dateStr}`,
      ].join('\n');
    };

    const copyEmail = () => {
      const text = buildEmailText();
      navigator.clipboard.writeText(text).then(()=>{
        setCopied(true);
        setTimeout(()=>setCopied(false), 3000);
      }).catch(()=>{
        // fallback
        const ta = document.createElement('textarea');
        ta.value = text; ta.style.position='fixed'; ta.style.opacity='0';
        document.body.appendChild(ta); ta.select(); document.execCommand('copy');
        document.body.removeChild(ta);
        setCopied(true); setTimeout(()=>setCopied(false), 3000);
      });
    };

    // Capture report card as PNG using dom-to-image
    const downloadImage = async () => {
      const el = reportCardRef.current;
      if (!el) return;
      setCapturing(true);
      try {
        await new Promise((resolve, reject) => {
          if (window.domtoimage) { resolve(); return; }
          const s = document.createElement('script');
          s.src = 'https://cdnjs.cloudflare.com/ajax/libs/dom-to-image/2.6.0/dom-to-image.min.js';
          s.onload = resolve; s.onerror = reject;
          document.head.appendChild(s);
        });
        const dataUrl = await window.domtoimage.toPng(el, { scale: 2, bgcolor: '#ffffff' });
        const a = document.createElement('a');
        a.href = dataUrl;
        a.download = `דוח_${(studentName||'תלמיד').replace(/\s+/g,'_')}_${dateStr.replace(/\./g,'-')}.png`;
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
      } catch(e) {
        console.error('dom-to-image error:', e);
        alert('שגיאה בצילום. נסה לצלם מסך ידנית.');
      }
      setCapturing(false);
    };

    // ── FORM STEP ──
    if (step === 'form') return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
        style={{background:'rgba(0,0,0,0.7)'}} dir="rtl"
        onClick={e => { if (e.target===e.currentTarget) setShowReport(false); }}>
        <div className={`${t.card} border ${t.border} rounded-3xl shadow-2xl w-full max-w-sm overflow-hidden`}
          onClick={e => e.stopPropagation()}>
          <div className="flex items-center justify-between p-5 border-b" style={{borderColor:theme==='dark'?'#334155':'#e2e8f0'}}>
            <div className="flex items-center gap-3">
              <div className="bg-emerald-600 p-2 rounded-xl"><Send size={16} className="text-white"/></div>
              <h2 className={`font-black text-base ${t.text}`}>דוח ביצועים למורה</h2>
            </div>
            <button onClick={()=>setShowReport(false)} className={`p-2 rounded-xl ${t.card2} border ${t.border} ${t.text3}`}><X size={15}/></button>
          </div>

          <div className="p-5 space-y-3">
            <div>
              <label className={`block text-xs font-bold ${t.text3} mb-1.5 uppercase tracking-wide`}>שם התלמיד</label>
              <input type="text" value={studentName} onChange={e=>setStudentName(e.target.value)}
                placeholder="הקלד שם מלא..."
                className={`w-full p-3 rounded-2xl border-2 ${t.input} focus:border-indigo-500 outline-none font-bold text-base`}
                dir="rtl" autoFocus/>
            </div>
            <div>
              <label className={`block text-xs font-bold ${t.text3} mb-1.5 uppercase tracking-wide`}>מייל המורה (אופציונלי – לתצוגה בטקסט)</label>
              <input type="email" value={teacherEmail} onChange={e=>setTeacherEmail(e.target.value)}
                placeholder="teacher@school.edu"
                className={`w-full p-3 rounded-2xl border-2 ${t.input} focus:border-indigo-500 outline-none font-mono text-sm`}
                dir="ltr"/>
            </div>

            {/* Stats preview */}
            <div className={`${t.card2} rounded-2xl p-3 border ${t.border} flex justify-around`}>
              {[{l:'דיוק',v:`${acc}%`,c:gradeColor},{l:'נכונות',v:stats.correct,c:'#3b82f6'},{l:'זמן',v:fmtTime(sessionTime),c:'#8b5cf6'}].map(s=>(
                <div key={s.l} className="text-center">
                  <div className="text-xl font-black font-mono" style={{color:s.c}}>{s.v}</div>
                  <div className={`text-xs ${t.text3} mt-0.5`}>{s.l}</div>
                </div>))}
            </div>

            {/* Copy email text */}
            <button onClick={copyEmail} disabled={!studentName.trim()}
              className={`w-full py-3.5 rounded-2xl font-black text-sm flex items-center justify-center gap-2 active:scale-95 transition-all ${
                studentName.trim()
                  ? copied ? 'bg-emerald-600 text-white' : 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-lg'
                  : `${t.card2} ${t.text3} cursor-not-allowed border ${t.border}`}`}>
              {copied ? '✅ הועתק! פתח מייל והדבק' : <><Send size={15}/> העתק טקסט לשליחה במייל</>}
            </button>

            {/* Download image */}
            <button onClick={()=>{ if(!studentName.trim()){alert('נא להזין שם');return;} setStep('report'); }}
              disabled={!studentName.trim()}
              className={`w-full py-3.5 rounded-2xl font-black text-sm flex items-center justify-center gap-2 active:scale-95 transition-all ${
                studentName.trim() ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : `${t.card2} ${t.text3} cursor-not-allowed border ${t.border}`}`}>
              <Download size={15}/> הורד דוח כתמונה PNG
            </button>

            <p className={`text-center text-xs ${t.text3}`}>
              העתק ← פתח Gmail/Outlook ← הדבק בגוף המייל
            </p>
          </div>
        </div>
      </div>
    );

    // ── REPORT CARD STEP ──
    return (
      <div className="fixed inset-0 z-50 overflow-y-auto" style={{background:'#0f172a'}} dir="rtl">
        {/* Top bar */}
        <div className="sticky top-0 z-10 flex items-center gap-2 p-3" style={{background:'#0f172a', borderBottom:'1px solid #1e293b'}}>
          <button onClick={()=>setStep('form')} className="px-4 py-2.5 rounded-2xl text-sm font-bold bg-slate-700 text-white">← חזור</button>
          <div className="flex-1 text-center">
            <p className="text-white font-black text-sm">הורד דוח כתמונה</p>
          </div>
          <button onClick={downloadImage} disabled={capturing || !studentName.trim()}
            className={`px-4 py-2.5 rounded-2xl font-black text-sm flex items-center gap-1.5 transition-all active:scale-95 ${capturing?'bg-emerald-800 text-emerald-300':'bg-emerald-600 hover:bg-emerald-500 text-white'}`}>
            {capturing ? '⏳' : <><Download size={14}/> שמור PNG</>}
          </button>
          <button onClick={()=>setShowReport(false)} className="p-2.5 rounded-2xl bg-slate-700 text-white"><X size={15}/></button>
        </div>

        {/* The report card that gets captured */}
        <div className="flex justify-center p-4 pb-8">
          <div ref={reportCardRef} style={{
            background:'#ffffff', width:'380px', borderRadius:'20px',
            padding:'22px', fontFamily:"'Segoe UI',Arial,sans-serif",
            color:'#1e293b', direction:'rtl'
          }}>
            {/* Header */}
            <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:'14px',paddingBottom:'12px',borderBottom:'3px solid #4f46e5'}}>
              <div style={{display:'flex',alignItems:'center',gap:'10px'}}>
                <div style={{width:'38px',height:'38px',background:'#4f46e5',borderRadius:'10px',display:'flex',alignItems:'center',justifyContent:'center',fontSize:'18px',flexShrink:0}}>🌐</div>
                <div>
                  <div style={{fontSize:'15px',fontWeight:900}}>תקשוב MASTER</div>
                  <div style={{fontSize:'9px',color:'#64748b'}}>בגרות 791381</div>
                </div>
              </div>
              <div style={{fontSize:'9px',color:'#94a3b8',textAlign:'left',lineHeight:1.8}}><div>📅 {dateStr}</div><div>🕐 {timeStr}</div></div>
            </div>
            {/* Student banner */}
            <div style={{background:'linear-gradient(135deg,#4f46e5,#7c3aed)',color:'white',borderRadius:'12px',padding:'11px 15px',marginBottom:'13px'}}>
              <div style={{fontSize:'15px',fontWeight:900,marginBottom:'1px'}}>👤 {studentName}</div>
              <div style={{fontSize:'9px',opacity:.85}}>דוח ביצועים – מערכת אימון לבגרות תקשוב</div>
            </div>
            {/* Stats 2×2 grid */}
            <div style={{display:'grid',gridTemplateColumns:'repeat(2,1fr)',gap:'7px',marginBottom:'13px'}}>
              {[
                {l:'דיוק כללי', v:`${acc}%`, c:gradeColor, sub:grade},
                {l:'תשובות נכונות', v:stats.correct, c:'#3b82f6'},
                {l:'⏱ זמן ביצוע', v:fmtTime(sessionTime), c:'#8b5cf6', mono:true},
                {l:'סה"כ שאלות', v:stats.total, c:'#64748b'}
              ].map((s,i)=>(
                <div key={i} style={{background:'#f8fafc',border:'1px solid #e2e8f0',borderRadius:'10px',padding:'10px',textAlign:'center'}}>
                  <div style={{fontSize:s.mono?'16px':'22px',fontWeight:900,color:s.c,fontFamily:s.mono?'monospace':'inherit'}}>{s.v}</div>
                  <div style={{fontSize:'8px',color:'#64748b',marginTop:'2px',fontWeight:600}}>{s.l}</div>
                  {s.sub&&<div style={{display:'inline-block',background:gradeColor,color:'white',padding:'1px 7px',borderRadius:'10px',fontSize:'8px',fontWeight:700,marginTop:'3px'}}>{s.sub}</div>}
                </div>
              ))}
            </div>
            {/* Per-category bars */}
            {catRows.length > 0 && (
              <div style={{marginBottom:'12px'}}>
                <div style={{fontSize:'10px',fontWeight:800,marginBottom:'7px',paddingBottom:'4px',borderBottom:'2px solid #e2e8f0'}}>📊 ביצועים לפי נושא</div>
                {catRows.map(x=>{
                  const col=x.pct>=75?'#10b981':x.pct>=50?'#f59e0b':'#ef4444';
                  return(<div key={x.cat} style={{display:'flex',alignItems:'center',gap:'6px',marginBottom:'5px'}}>
                    <span style={{minWidth:'115px',fontSize:'9px',fontWeight:600,color:'#374151'}}>{x.cat}</span>
                    <div style={{flex:1,background:'#f1f5f9',borderRadius:'20px',height:'7px',overflow:'hidden'}}>
                      <div style={{height:'7px',borderRadius:'20px',background:col,width:`${x.pct}%`}}/>
                    </div>
                    <span style={{minWidth:'26px',fontSize:'9px',fontWeight:700,color:col,textAlign:'left'}}>{x.pct}%</span>
                    <span style={{fontSize:'8px',color:'#94a3b8'}}>({x.c}/{x.t})</span>
                  </div>);})}
              </div>
            )}
            {/* Weak topics */}
            {weakCats.length > 0 && (
              <div style={{marginBottom:'11px'}}>
                <div style={{fontSize:'10px',fontWeight:800,marginBottom:'7px',paddingBottom:'4px',borderBottom:'2px solid #e2e8f0'}}>⚠️ נושאים לשיפור</div>
                {weakCats.map(x=>(
                  <div key={x.cat} style={{background:'#fef2f2',border:'1px solid #fecaca',borderRadius:'7px',padding:'4px 8px',marginBottom:'3px',fontSize:'9px',color:'#991b1b'}}>
                    ⚠ <b>{x.cat}</b> — {x.pct}% ({x.c}/{x.t})
                  </div>))}
              </div>
            )}
            {/* Strong topics */}
            {strongCats.length > 0 && (
              <div style={{marginBottom:'11px'}}>
                <div style={{fontSize:'10px',fontWeight:800,marginBottom:'7px',paddingBottom:'4px',borderBottom:'2px solid #e2e8f0'}}>✅ נושאים חזקים</div>
                {strongCats.map(x=>(
                  <div key={x.cat} style={{background:'#f0fdf4',border:'1px solid #bbf7d0',borderRadius:'7px',padding:'4px 8px',marginBottom:'3px',fontSize:'9px',color:'#166534'}}>
                    ✓ <b>{x.cat}</b> — {x.pct}% ({x.c}/{x.t})
                  </div>))}
              </div>
            )}
            {/* Mistakes */}
            {mistakeQs.length > 0 && (
              <div style={{marginBottom:'11px'}}>
                <div style={{fontSize:'10px',fontWeight:800,marginBottom:'7px',paddingBottom:'4px',borderBottom:'2px solid #e2e8f0'}}>📝 שאלות שטעה ({stats.mistakes.length} סה"כ)</div>
                {mistakeQs.map(q=>(
                  <div key={q.id} style={{background:'#fef2f2',border:'1px solid #fecaca',borderRadius:'6px',padding:'3px 7px',marginBottom:'3px',fontSize:'8.5px',color:'#991b1b'}}>
                    ⚠ <b>[{q.cat}]</b> {q.q.substring(0,60)}{q.q.length>60?'...':''}
                  </div>))}
                {stats.mistakes.length>8&&<div style={{fontSize:'8px',color:'#94a3b8',marginTop:'2px'}}>...ועוד {stats.mistakes.length-8} נוספות</div>}
              </div>
            )}
            {/* Footer */}
            <div style={{marginTop:'10px',paddingTop:'8px',borderTop:'2px solid #e2e8f0',fontSize:'8px',color:'#94a3b8',textAlign:'center'}}>
              תקשוב MASTER • {dateStr} • {timeStr}
            </div>
          </div>
        </div>
      </div>
    );
  };



  // ── DASHBOARD ───────────────────────────────────────────────
  if(view==='dashboard'){
    const acc=stats.total>0?Math.round((stats.correct/stats.total)*100):0;
    return(
    <div className={`min-h-screen ${t.bg} p-4 md:p-6 transition-colors`} dir="rtl" style={{fontFamily:"'Segoe UI',Tahoma,Arial,sans-serif"}}>
      <ReportModal/>
      <header className="max-w-5xl mx-auto mb-5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="bg-indigo-600 p-3 rounded-2xl shadow"><Network className="text-white" size={24}/></div>
          <div>
            <h1 className={`text-xl md:text-2xl font-black ${t.text}`}>תקשוב MASTER</h1>
            <p className="text-indigo-500 text-xs font-bold">בגרות 791381 · {Q_DB.length} שאלות</p>
          </div>
        </div>
        <Tb/>
      </header>
      <main className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-4 gap-4">
        <div className="lg:col-span-1 space-y-3">
          <div className={`${t.card} rounded-3xl p-5 border ${t.border} shadow`}>
            <p className={`text-xs font-bold ${t.text3} uppercase tracking-widest mb-3`}>הישגים</p>
            <span className={`text-4xl font-black ${acc>=70?'text-emerald-500':acc>=50?'text-amber-500':'text-rose-500'}`}>{acc}%</span>
            <p className={`${t.text3} text-xs mt-1 mb-3`}>דיוק כללי</p>
            <div className="grid grid-cols-2 gap-2">
              {[{l:'נכונות',v:stats.correct},{l:'תרגלת',v:stats.total}].map(s=>(
                <div key={s.l} className={`${t.card2} rounded-xl p-3 text-center border ${t.border}`}>
                  <p className={`text-xs ${t.text3} mb-1`}>{s.l}</p>
                  <p className={`text-xl font-black ${t.text}`}>{s.v}</p>
                </div>))}
            </div>
          </div>
          <button onClick={()=>startCat('חולשות')} disabled={!stats.mistakes.length}
            className={`w-full p-4 rounded-2xl font-bold text-sm flex items-center justify-between border transition-all ${stats.mistakes.length?`${theme==='dark'?'bg-amber-950 text-amber-400 border-amber-800':'bg-amber-50 text-amber-700 border-amber-200'}`:`${t.card2} ${t.text3} ${t.border} cursor-not-allowed`}`}>
            <div className="flex items-center gap-2"><AlertTriangle size={15}/><span>חולשות</span></div>
            <span className={`${t.card} px-2 py-0.5 rounded-lg text-xs border ${t.border}`}>{stats.mistakes.length}</span>
          </button>
          <button onClick={()=>startCat('הכל')}
            className="w-full p-4 rounded-2xl font-bold text-sm bg-indigo-600 text-white hover:bg-indigo-700 flex items-center justify-between active:scale-95">
            <div className="flex items-center gap-2"><PlayCircle size={15}/><span>מרתון ({MARATHON_COUNT})</span></div>
          </button>
          {stats.total>0&&(
            <button onClick={()=>setShowReport(true)}
              className="w-full p-4 rounded-2xl font-bold text-sm bg-emerald-600 text-white hover:bg-emerald-700 flex items-center justify-center gap-2 active:scale-95">
              <Send size={15}/> שלח דוח למורה
            </button>
          )}
          {stats.total>0&&<button onClick={()=>setShowResetConfirm(true)}
            className={`w-full p-2 rounded-xl text-xs font-bold border ${t.border} ${t.text3} hover:text-rose-600 hover:border-rose-300 transition-all active:scale-95`}>🗑 אפס סטטיסטיקה</button>}

          {/* ── Reset Confirmation Modal ── */}
          {showResetConfirm&&(
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{background:'rgba(0,0,0,0.55)'}}>
              <div className={`${t.card} border ${t.border} rounded-3xl p-6 shadow-2xl max-w-xs w-full text-center`} dir="rtl">
                <div className="text-5xl mb-3">⚠️</div>
                <h3 className={`font-black text-lg ${t.text} mb-2`}>אפס סטטיסטיקה?</h3>
                <p className={`text-sm ${t.text2} mb-5 leading-relaxed`}>
                  כל הנתונים יימחקו לצמיתות —<br/>ציונים, שגיאות וסטטיסטיקת נושאים.<br/><span className="font-bold text-rose-500">לא ניתן לשחזר!</span>
                </p>
                <div className="flex gap-3">
                  <button onClick={()=>setShowResetConfirm(false)}
                    className={`flex-1 py-2.5 rounded-2xl font-bold text-sm ${t.card2} ${t.text} border ${t.border} hover:border-slate-400 transition-all active:scale-95`}>
                    ביטול
                  </button>
                  <button onClick={()=>{setStats({correct:0,total:0,mistakes:[],catStats:{}});setShowResetConfirm(false);}}
                    className="flex-1 py-2.5 rounded-2xl font-bold text-sm bg-rose-600 hover:bg-rose-500 text-white transition-all active:scale-95">
                    🗑 אפס הכל
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
        <div className="lg:col-span-3">
          <div className={`flex gap-1 mb-4 ${t.card2} rounded-2xl p-1 border ${t.border} w-fit`}>
            {[{k:'topics',l:'נושאים',i:<BookOpen size={13}/>},{k:'exams',l:'בחנים (10 שאלות)',i:<ClipboardList size={13}/>}].map(tb=>(
              <button key={tb.k} onClick={()=>setTab(tb.k)}
                className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all ${tab===tb.k?'bg-indigo-600 text-white':`${t.text3}`}`}>
                {tb.i}{tb.l}
              </button>))}
          </div>
          {tab==='topics'&&(
            <div className={`${t.card} rounded-3xl p-5 border ${t.border}`}>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {CATEGORIES.map(cat=>{
                  const count = Q_DB.filter(q=>q.cat===cat).length;
                  const meta = CAT_META[cat] || {color:'#6366f1', bg:'#e0e7ff', darkBg:'rgba(99,102,241,0.15)', icon:'📚'};
                  const cs = stats.catStats?.[cat];
                  const pct = cs && cs.t > 0 ? Math.round((cs.c/cs.t)*100) : null;
                  const isDark = theme === 'dark';
                  return(
                  <div key={cat} className={`rounded-2xl border overflow-hidden transition-all`}
                    style={{borderColor: isDark ? 'rgba(255,255,255,0.1)' : meta.color+'33', background: isDark ? meta.darkBg : meta.bg}}>
                    {/* main clickable area */}
                    <button onClick={()=>startCat(cat)} className="w-full p-4 text-right group">
                      <div className="flex items-start justify-between mb-2">
                        <div className="p-2 rounded-xl" style={{background:meta.color, color:'white'}}>
                          {meta.icon}
                        </div>
                        {pct !== null && (
                          <span className="text-xs font-black px-2 py-0.5 rounded-lg" style={{color:meta.color, background: isDark ? 'rgba(0,0,0,0.3)' : 'rgba(255,255,255,0.7)'}}>
                            {pct}%
                          </span>
                        )}
                      </div>
                      <h4 className={`font-black text-sm mb-0.5`} style={{color: isDark ? 'white' : '#1e293b'}}>{cat}</h4>
                      <p className={`text-xs ${t.text3}`}>{count} שאלות</p>
                    </button>
                    {/* bottom action bar */}
                    <div className="border-t" style={{borderColor: isDark ? 'rgba(255,255,255,0.08)' : meta.color+'22'}}>
                      <button onClick={()=>startCat(cat)}
                        className={`w-full py-2 text-xs font-bold transition-all hover:opacity-80`}
                        style={{color:meta.color}}>
                        תרגל ▶
                      </button>
                    </div>
                  </div>
                );})}
              </div>
            </div>
          )}
          {tab==='exams'&&(
            <div className={`${t.card} rounded-3xl p-5 border ${t.border}`}>
              <p className={`text-xs ${t.text3} mb-4`}>בחן קצר (10 שאלות) – נושאים משולבים</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {MINI_EXAMS.map(ex=>(
                  <button key={ex.id} onClick={()=>launchQuiz(ex.ids.map(id=>Q_DB.find(q=>q.id===id)).filter(Boolean),ex.name)}
                    className={`p-4 rounded-2xl border ${t.card2} ${t.border} text-right group transition-all active:scale-95 hover:border-indigo-400`}>
                    <div className="flex justify-between items-center mb-2">
                      <span className="bg-indigo-600 text-white text-xs px-2 py-0.5 rounded-lg font-bold">10 שאלות</span>
                      <ChevronLeft className={`${t.text3} group-hover:text-indigo-500`} size={13}/>
                    </div>
                    <h4 className={`font-black text-sm mb-1 ${t.text}`}>{ex.name}</h4>
                    <p className={`${t.text3} text-xs`}>{ex.desc}</p>
                  </button>))}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>);
  }

  // ── QUIZ ────────────────────────────────────────────────────
  if(view==='quiz'){
    if(!currentQuestions.length||currentIndex>=currentQuestions.length)
      return(<div className={`min-h-screen ${t.bg} flex items-center justify-center`} dir="rtl">
        <div className="text-center"><p className={`${t.text} text-xl mb-4`}>שגיאה</p>
        <button onClick={()=>setView('dashboard')} className="bg-indigo-600 text-white px-6 py-3 rounded-2xl font-bold">חזור</button></div></div>);
    const q=currentQuestions[currentIndex];
    const TopoComp=q.topoKey?TopoSVG[q.topoKey]:null;
    const isCLI=q.type==='cli';
    const qHeb=isHeb(q.q);
    const isMultiLine=isCLI&&q.ans&&q.ans[0]&&q.ans[0].includes('\n');
    return(
    <div className={`min-h-screen ${t.bg} p-4 md:p-8 flex flex-col items-center transition-colors`} dir="rtl" style={{fontFamily:"'Segoe UI',Tahoma,Arial,sans-serif"}}>
      <ReportModal/>
      <div className="w-full max-w-2xl flex justify-between items-center mb-5">
        <button onClick={()=>{ setTimerActive(false); setView('dashboard'); }} className={`p-2 ${t.card} rounded-2xl border ${t.border} ${t.text3}`}><XCircle size={19}/></button>
        <div className="flex-grow mx-3">
          <div className={`flex justify-between text-xs font-bold ${t.text3} mb-1`}>
            <span>{currentIndex+1} / {currentQuestions.length}</span>
            <span className="flex items-center gap-1">
              <span>⏱</span>
              <span className="font-mono tabular-nums text-indigo-500">{fmtTime(sessionTime)}</span>
              {q.diff&&<span className="mr-1">{DIFF_LABELS[q.diff]||''} {q.diff}</span>}
            </span>
          </div>
          <div className={`w-full h-2 ${t.card2} rounded-full overflow-hidden border ${t.border}`}>
            <div className="bg-indigo-500 h-full transition-all duration-500" style={{width:`${(currentIndex/currentQuestions.length)*100}%`}}/>
          </div>
        </div>
        <Tb/>
      </div>
      <div className={`w-full max-w-2xl ${t.card} rounded-3xl border ${t.border} p-6 md:p-8 flex flex-col shadow-lg`}>
        <div className="mb-4">
          <div className="flex gap-2 mb-3 flex-wrap">
            <span className={`px-2 py-0.5 ${t.card2} ${t.text3} text-xs font-bold rounded-lg border ${t.border}`}>{q.cat}</span>
            {isCLI&&<span className="px-2 py-0.5 bg-emerald-100 text-emerald-700 text-xs font-bold rounded-lg border border-emerald-200">💻 פקודת CLI</span>}
          </div>
          <h2 className={`text-base md:text-lg font-black ${t.text} leading-snug`} dir={qHeb?'rtl':'ltr'}>{q.q}</h2>
        </div>
        {TopoComp&&<div className="mb-4"><TopoComp theme={theme}/></div>}
        {isCLI&&(
          <div className={`${t.code} rounded-2xl p-4 mb-4 border border-slate-700`} dir="ltr">
            <div className="text-xs font-bold text-slate-500 uppercase mb-2">הקשר</div>
            {q.show&&q.show.split('\n').map((line,i)=>(<div key={i} className="text-slate-400 font-mono text-sm">{line}</div>))}
            <div className="mt-2 bg-indigo-900/40 border border-indigo-700 rounded-xl p-2">
              <span className="text-indigo-300 font-mono text-sm">{q.prompt}</span>
              <span className="text-yellow-300 font-mono text-sm ml-1">▋</span>
            </div>
            {q.hint&&<div className="mt-2 text-xs text-slate-500 italic">💡 {q.hint}</div>}
          </div>
        )}
        {(q.type==='mc'||q.type==='topo')&&(
          <div className="space-y-2 mb-5 flex-grow">
            {q.options.map((opt,i)=>{
              const sel=userInput===i.toString(),optHeb=isHeb(opt);
              return(
              <button key={i} disabled={!!feedback} onClick={()=>setUserInput(i.toString())}
                dir={optHeb?'rtl':'ltr'}
                className={`w-full p-3.5 rounded-2xl border-2 transition-all font-bold text-sm flex items-center justify-between ${sel?'border-indigo-500 bg-indigo-50 text-indigo-700':`${t.card2} ${t.border} ${t.text2} hover:border-indigo-300`}`}>
                <span className={`flex-1 ${optHeb?'text-right':'text-left font-mono'}`}>{opt}</span>
                <div className={`w-4 h-4 rounded-full border-2 shrink-0 mr-3 flex items-center justify-center ${sel?'border-indigo-500 bg-indigo-500':'border-slate-300'}`}>
                  {sel&&<div className="w-1.5 h-1.5 bg-white rounded-full"/>}
                </div>
              </button>);})}
          </div>
        )}
        {isCLI&&(
          <div className="mb-5 flex-grow">
            <textarea autoFocus disabled={!!feedback} value={userInput}
              onChange={e=>setUserInput(e.target.value)}
              onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&userInput&&!feedback){e.preventDefault();handleCheck();}}}
              placeholder={isMultiLine?"הקלד פקודות (Shift+Enter לשורה חדשה, Enter לבדיקה)":"הקלד פקודה... (Enter לבדיקה)"}
              dir="ltr" rows={isMultiLine?4:2}
              className={`w-full p-4 rounded-2xl border-2 ${t.input} focus:border-indigo-500 outline-none text-left font-mono text-sm resize-none`}
            />
          </div>
        )}
        {feedback?(
          <div className={`rounded-2xl border overflow-hidden ${feedback.isCorrect?'border-emerald-200':'border-rose-200'}`}
            style={{background: feedback.isCorrect
              ? (theme==='dark'?'rgba(16,185,129,0.1)':'#f0fdf4')
              : (theme==='dark'?'rgba(239,68,68,0.1)':'#fff1f2')}}>
            {/* top row */}
            <div className="flex items-start gap-3 p-4">
              <div className={`p-2 rounded-xl shrink-0 ${feedback.isCorrect?'bg-emerald-500':'bg-rose-500'}`}>
                {feedback.isCorrect?<CheckCircle2 size={20} className="text-white"/>:<XCircle size={20} className="text-white"/>}
              </div>
              <div className="flex-1 min-w-0">
                <h4 className={`font-black text-sm ${feedback.isCorrect?'text-emerald-700':'text-rose-700'}`}>
                  {feedback.isCorrect?'נכון! 🎯':'לא נכון'}
                </h4>
                {!feedback.isCorrect&&isCLI&&(
                  <div className="mt-1 bg-slate-900 rounded-xl p-2 border border-slate-700 mb-1" dir="ltr">
                    <p className="text-xs text-slate-400 mb-1">✅ תשובה נכונה:</p>
                    <pre className="text-emerald-400 font-mono text-xs whitespace-pre-wrap">{q.ans[0]}</pre>
                  </div>
                )}
                <p className={`text-xs mt-1 ${feedback.isCorrect?'text-emerald-600':'text-rose-600'}`} dir="rtl">{q.exp}</p>
              </div>
            </div>

            {/* expand / collapse learn button */}
            {q.learn && (
              <button onClick={()=>setExpandedLearn(e=>!e)}
                className={`w-full flex items-center justify-between px-4 py-3 text-sm font-black border-t-2 transition-all active:scale-95 ${
                  expandedLearn
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : feedback.isCorrect
                      ? 'border-emerald-300 text-emerald-800 bg-emerald-50 hover:bg-emerald-100'
                      : 'border-rose-300 text-rose-800 bg-rose-50 hover:bg-rose-100'
                }`}>
                <span className="flex items-center gap-2">
                  <span className="text-base">📖</span>
                  <span>{expandedLearn ? 'סגור חומר לימוד' : '▸ הרחב — חומר לימוד מפורט'}</span>
                </span>
                <span className="text-lg leading-none">{expandedLearn?'▲':'▼'}</span>
              </button>
            )}

            {/* expanded learn content */}
            {expandedLearn && q.learn && (
              <div className={`px-4 pb-4 pt-3 border-t text-xs leading-relaxed whitespace-pre-line ${
                feedback.isCorrect?'border-emerald-200 text-emerald-900':'border-rose-200 text-rose-900'}`}
                style={{background: feedback.isCorrect?'rgba(16,185,129,0.06)':'rgba(239,68,68,0.06)'}}
                dir="rtl">
                {q.learn}
              </div>
            )}

            {/* next button */}
            <div className="px-4 pb-4 pt-1">
              <button onClick={handleNext}
                className={`w-full px-5 py-2.5 rounded-2xl font-black text-white text-sm active:scale-95 transition-all ${
                  feedback.isCorrect?'bg-emerald-600 hover:bg-emerald-500':'bg-rose-600 hover:bg-rose-500'}`}>
                {currentIndex===currentQuestions.length-1?'סיום ←':'הבא ←'}
              </button>
            </div>
          </div>
        ):(
          <button onClick={handleCheck} disabled={!userInput}
            className={`w-full py-3.5 rounded-2xl font-black text-base active:scale-95 transition-all ${!userInput?`${t.card2} ${t.text3} cursor-not-allowed border ${t.border}`:`${t.accentBtn} text-white shadow-lg`}`}>
            בדוק תשובה
          </button>
        )}
      </div>
    </div>);
  }

  // ── REPORT ──────────────────────────────────────────────────
  if(view==='report'){
    const total=sessionScore.total||1,acc=Math.round((sessionScore.correct/total)*100);
    return(
    <div className={`min-h-screen ${t.bg} flex items-center justify-center p-6 transition-colors`} dir="rtl" style={{fontFamily:"'Segoe UI',Tahoma,Arial,sans-serif"}}>
      <ReportModal/>
      <div className={`${t.card} border ${t.border} p-8 rounded-3xl shadow-2xl max-w-sm w-full text-center`}>
        <div className="text-5xl mb-4">{acc>=80?'🏆':acc>=60?'📚':'💪'}</div>
        <h2 className={`text-2xl font-black ${t.text} mb-1`}>סיכום</h2>
        <p className={`${t.text3} text-sm mb-5`}>{quizLabel}</p>
        <div className="grid grid-cols-2 gap-3 mb-6">
          <div className={`${t.card2} p-4 rounded-2xl border ${t.border}`}>
            <p className={`text-xs ${t.text3} mb-1`}>הצלחה</p>
            <p className={`text-3xl font-black ${acc>=55?'text-emerald-500':'text-rose-500'}`}>{acc}%</p>
          </div>
          <div className={`${t.card2} p-4 rounded-2xl border ${t.border}`}>
            <p className={`text-xs ${t.text3} mb-1`}>נכונות</p>
            <p className={`text-3xl font-black ${t.text}`}>{sessionScore.correct}/{total}</p>
          </div>
          <div className={`${t.card2} p-4 rounded-2xl border ${t.border} col-span-2`}>
            <p className={`text-xs ${t.text3} mb-1`}>⏱ זמן ביצוע</p>
            <p className={`text-3xl font-black font-mono ${t.text}`}>{fmtTime(sessionTime)}</p>
          </div>
        </div>
        <div className="space-y-2">
          <button onClick={()=>launchQuiz(quizIds.map(id=>Q_DB.find(q=>q.id===id)).filter(Boolean),quizLabel)}
            className={`w-full ${t.accentBtn} text-white py-3 rounded-2xl font-black text-sm active:scale-95`}>
            תרגל שוב
          </button>
          {stats.mistakes.length>0&&(
            <button onClick={()=>startCat('חולשות')}
              className={`w-full ${theme==='dark'?'bg-amber-950 text-amber-400 border-amber-800':'bg-amber-50 text-amber-700 border-amber-200'} border py-3 rounded-2xl font-black text-sm active:scale-95 flex items-center justify-center gap-2`}>
              <AlertTriangle size={14}/> חולשות ({stats.mistakes.length})
            </button>
          )}
          <button onClick={()=>setShowReport(true)}
            className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-3 rounded-2xl font-black text-sm active:scale-95 flex items-center justify-center gap-2">
            <Send size={14}/> שלח דוח למורה
          </button>
          <button onClick={()=>setView('dashboard')} className={`w-full ${t.card2} ${t.text} border ${t.border} py-3 rounded-2xl font-black text-sm active:scale-95`}>
            דשבורד
          </button>
        </div>
      </div>
    </div>);
  }

  return null;
}

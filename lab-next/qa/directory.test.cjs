'use strict';
// A-START-01 六章目录静态契约检查（不依赖浏览器与样章）。
// 运行：node --test lab-next/qa/directory.test.cjs
// 目录尚未合入时显式 skip，不把计划写成通过；浏览器验收见 directory-ui.cjs。
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const DIRECTORY = process.env.LAB_NEXT_DIR || path.join(__dirname, '..', 'directory', 'index.html');

test('六章目录：第一、二章与 3.1、3.2 可试学，22 节仍规划中，第六章末单列工程库入口', {
  skip: !fs.existsSync(DIRECTORY) && 'lab-next/directory/index.html 尚未提供（A-START-01 目录候选未合入）',
}, () => {
  const html = fs.readFileSync(DIRECTORY, 'utf8');
  // 静态原型：无脚本、无表单控件、无进度语义。
  assert.equal(/<script\b/i.test(html), false, '目录原型不应包含脚本');
  assert.equal(/<(button|input|select|textarea|progress|meter)\b/i.test(html), false, '目录原型不应包含按钮、输入控件或进度条');
  assert.equal(/\bsrc\s*=\s*["']https?:/i.test(html), false, '不应引用外部资源');

  // 小节计数与状态：37 节 = 15 可试学 + 22 规划中。
  const lessons = [...html.matchAll(/<li class="lesson ([^"]*)" data-lesson="([^"]+)">/g)]
    .map(m => ({classes: m[1].split(/\s+/), id: m[2]}));
  assert.equal(lessons.length, 37, '六章目录应共 37 节');
  const open = lessons.filter(l => l.classes.includes('lesson--open')).map(l => l.id);
  const planned = lessons.filter(l => l.classes.includes('lesson--planned'));
  assert.deepEqual(open, ['1.1', '1.2', '1.3', '1.4', '1.5', '1.6', '1.7', '2.1', '2.2', '2.3', '2.4', '2.5', '2.6', '3.1', '3.2']);
  assert.equal(planned.length, 22);
  for (const lesson of lessons) {
    assert.equal(lesson.classes.includes('lesson--open') !== lesson.classes.includes('lesson--planned'), true,
      lesson.id + ' 应且只应属于可试学或规划中之一');
  }

  // 除试学路径外，只允许第六章末独立的工程库过渡页。
  const hrefs = [...html.matchAll(/<a\b[^>]*\bhref="([^"]*)"/g)].map(m => m[1]);
  const gateway = '../projects/navigation/index.html';
  assert.equal(hrefs.filter(h => h === gateway).length, 1);
  assert.match(html, /id="ch6"[\s\S]*?data-lesson="6\.3"[\s\S]*?<\/ol>\s*<aside class="project-entry"[\s\S]*?id="go-projects" href="\.\.\/projects\/navigation\/index\.html"/);
  assert.ok(fs.existsSync(path.resolve(path.dirname(DIRECTORY), gateway)), '工程项目过渡页必须存在');
  const external = [...new Set(hrefs.filter(h => !h.startsWith('#') && h !== gateway))].sort();
  const chapterLinks = Array.from({length: 8}, (_,i) => '../chapter1/index.html#' + (i+1));
  const capacitor = '../teaching/capacitor.html';
  assert.deepEqual(external, [...chapterLinks, '../chapter2/index.html#check', '../chapter2/index.html#divider', '../chapter2/index.html#drive', '../chapter2/index.html#exam', '../chapter2/index.html#filter', '../chapter2/index.html#light', '../chapter2/index.html#pulls', '../chapter2/index.html#reading', '../chapter3/power/index.html', '../chapter3/requirements/index.html', '../chapter3/system/index.html', '../index.html#loop', '../index.html#night', capacitor, '../teaching/first-light/index.html']);
  assert.equal(hrefs.filter(h => h === capacitor).length, 2);
  assert.match(html, /data-lesson="1\.2"(?:(?!<\/li>)[\s\S])*href="\.\.\/teaching\/capacitor\.html"/);
  for (const [i, href] of chapterLinks.entries()) {
    assert.equal(hrefs.filter(h => h === href).length, 1);
    if(i<7) assert.ok(html.split('data-lesson="1.'+(i+1)+'"')[1].split('</li>')[0].includes('href="'+href+'"'));
  }
  assert.ok(fs.existsSync(path.resolve(path.dirname(DIRECTORY),'../chapter1/index.html')));
  assert.match(html, /15 节可试学/);
  for (const href of ["../chapter3/power/index.html", "../teaching/first-light/index.html"]) {
    assert.equal(hrefs.filter(x => x === href).length, 1);
    assert.ok(fs.existsSync(path.resolve(path.dirname(DIRECTORY), href)));
  }
  assert.match(html, /id="start-light" href="\.\.\/teaching\/first-light\/index\.html">零基础入门 · 10 节/);
  assert.ok(html.split('data-lesson="3.2"')[1].split('</li>')[0].includes('href="../chapter3/power/index.html"'));
  const third = '../chapter3/requirements/index.html';
  assert.ok(html.split('data-lesson="3.1"')[1].split('</li>')[0].includes('href="'+third+'"'));
  assert.ok(fs.existsSync(path.resolve(path.dirname(DIRECTORY),third)));
  const second = '../chapter2/index.html';
  const host = fs.readFileSync(path.resolve(path.dirname(DIRECTORY),second), 'utf8');
  for (const [id, name] of [['2.1','reading'],['2.2','divider'],['2.3','pulls'],['2.4','filter'],['2.5','drive'],['2.6','light']]) {
    const row = html.split('data-lesson="' + id + '"')[1].split('</li>')[0];
    assert.ok(row.includes('href="' + second + '#' + name + '"'));
    assert.ok(host.includes('data-page="' + name + '/index.html"'));
    assert.ok(fs.existsSync(path.resolve(path.dirname(DIRECTORY),'../chapter2',name,'index.html')));
  }
  assert.ok(host.includes('href="../directory/index.html#ch2"'));
  assert.ok(host.includes('id="check"'));
  const page = fs.readFileSync(path.resolve(path.dirname(DIRECTORY), capacitor), 'utf8');
  assert.match(page, /href="\.\.\/directory\/index\.html#ch1"/);
  assert.match(page, /href="\.\.\/index\.html#night"/);
  assert.equal(/\bhref="(?:https?:|\/\/|javascript:)[^"]*"/i.test(html), false, '不应含外部、协议相对或脚本链接');
  // 保留最初两张卡片与对应的小节行。
  assert.equal(hrefs.filter(h => h === '../index.html#loop').length, 2, '../index.html#loop 应在首屏卡片与 1.1 小节各一处');
  assert.equal(hrefs.filter(h => h === '../index.html#night').length, 2, '../index.html#night 应在首屏卡片与 2.6 小节各一处');

  // 三个通信专题与 4.5 / 5.5 的练习标记。
  for (const block of [/3\.5 A[\s\S]{0,800}?UART[\s\S]{0,200}?I²C[\s\S]{0,120}?SPI/, /3\.5 B[\s\S]{0,400}?RS-485/, /3\.5 C[\s\S]{0,400}?CAN/]) {
    assert.match(html, block, '缺少通信专题：' + block);
  }
  assert.ok((html.match(/class="topic"/g) || []).length === 3, '应有 3 个通信专题');
  assert.ok((html.match(/4\.5 布线练习/g) || []).length >= 3, '三个通信专题应各有 4.5 布线练习');
  assert.ok((html.match(/5\.5 排故练习/g) || []).length >= 3, '三个通信专题应各有 5.5 排故练习');
  assert.match(html, /data-lesson="4\.5"[\s\S]{0,1200}?通信布线练习[\s\S]{0,300}?RS-485[\s\S]{0,100}?CAN/,
    '4.5 应标出 RS-485/CAN 通信布线练习');
  assert.match(html, /data-lesson="5\.5"[\s\S]{0,1200}?通信排故练习[\s\S]{0,400}?RS-485[\s\S]{0,200}?发送使能[\s\S]{0,200}?CAN/,
    '5.5 应标出 RS-485/CAN 通信排故练习');

  // 首屏两张试学卡片与“第一次打开”的起点说明。
  assert.ok((html.match(/class="try-card\b/g) || []).length === 2, '首屏应有两张试学卡片');
  assert.match(html, /id="try"[\s\S]{0,1600}?认识电阻[\s\S]{0,1600}?接回回线[\s\S]{0,1600}?自动夜灯/, '首屏先说明电阻，再介绍接线与自动夜灯');
  assert.match(html, /第一次打开先试入门篇[\s\S]{0,200}?1\.1[\s\S]{0,60}?认识电阻/, '应写明基础课程从 1.1 认识电阻开始');
});

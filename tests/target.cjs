'use strict';
const path=require('node:path');
module.exports=path.resolve(__dirname,'..',process.env.PULSE_RELEASE==='1'?'PulseLab.html':'preview.html');
console.log('Offline test target:',module.exports);

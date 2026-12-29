'use strict';
const fs=require('node:fs'),path=require('node:path');
require('./pair.js');
module.exports=function content(folder=path.join(__dirname,'../sirius/content')){
 const file=path.join(folder,'40.json');
 if(!fs.existsSync(file))return null;
 return LabPair.validate(JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,'')));
};

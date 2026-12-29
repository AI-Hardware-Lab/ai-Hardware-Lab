'use strict';
const fs=require('node:fs'),path=require('node:path');
for(const f of ['devices','device-art','macros','model','engine','boards'])require('../sim/'+f);
for(const f of ['kits','measure','grade','synchronize','examples','backup','instruments','engineering','packages','design','cards','drills','growth','projects','clinic','track'])require('../'+f);
for(const n of [61,73,85,97,109])if(fs.existsSync(path.join(__dirname,'../track-'+n+'.js')))require('../track-'+n);
if(fs.existsSync(path.join(__dirname,'../capstones.js')))require('../capstones');
for(const f of ['concepts','path','bridge','motion','roles','challenge','fault-bank','assess','mission','field','pcb','review','stock','mastery','deep','references','inside','inside-art','sheet','sheet-art','product','product-cases','open','open-samples','fan','copper','layout','copper-analysis','board','pcb-check','pcb-fan','boardwork','routing','pcb-art','open-power','system','bench-fit','mentor-catalog','mentor','inverter','motor-study','route'])require('../'+f);
require('../polaris/pair.js');
module.exports=LabTrack;

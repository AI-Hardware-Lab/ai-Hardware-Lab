(() => {
  const paths={
    folder:'M3 7V5a2 2 0 012-2h5l3 3h6a2 2 0 012 2v2M3 7v12a2 2 0 002 2h14a2 2 0 002-2l1-8H7L4 20',
    down:'m6 9 6 6 6-6',right:'m9 6 6 6-6 6',cloud:'M7 18H6a5 5 0 01-1-9.9A7 7 0 0118 8a5 5 0 011 10h-2m-9-4 3 3 5-5',
    pause:'M7 5h3v14H7zM15 5h3v14h-3z',play:'M6 4l13 8-13 8z',step:'M5 5l10 7-10 7zM19 5v14',
    reset:'M3 4v6h6M3.5 9a9 9 0 118 12 9 9 0 01-8-5',
    download:'M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 002 2h12a2 2 0 002-2v-4',
    help:'M22 12a10 10 0 11-20 0 10 10 0 1120 0M9.5 9a2.6 2.6 0 115 1c-.5 1.5-2.5 1.5-2.5 3.4m0 3.3v.2',
    layers:'m12 2 10 5-10 5L2 7zM2 12l10 5 10-5M2 17l10 5 10-5',
    leftpanel:'M5 4h14a2 2 0 012 2v12a2 2 0 01-2 2H5a2 2 0 01-2-2V6a2 2 0 012-2M9 4v16m7-11-3 3 3 3',
    search:'M17 10a7 7 0 11-14 0 7 7 0 1114 0m-2 5 6 6',plus:'M12 5v14M5 12h14',minus:'M5 12h14',close:'M6 6l12 12M6 18 18 6',
    fit:'M3 9V4h6m6 0h6v5M3 15v5h6m6 0h6v-5M8 9h8v6H8z',
    grid:[5,12,19].map(x=>[5,12,19].map(y=>'M'+x+' '+y+'h.15').join('')).join(''),
    activity:'M2 12h5l3-9 4 18 3-9h5',
    scope:'M2 12c2.5 0 2.5-7 5-7 4 0 5 14 9 14 3 0 3-7 6-7',expand:'M9 3H3v6M15 3h6v6M3 15v6h6m12-6v6h-6',
    shrink:'M3 9h6V3m6 0v6h6m-6 12v-6h6M3 15h6v6',
    sliders:'M3 7h3m4 0h11M3 17h11m4 0h3M10 7a2 2 0 11-4 0 2 2 0 114 0M18 17a2 2 0 11-4 0 2 2 0 114 0',
    timer:'M20 14a8 8 0 11-16 0 8 8 0 1116 0M10 2h4m-2 4V2m6 6 2-2m-8 8 3-4',
    keyboard:'M4 5h16a2 2 0 012 2v10a2 2 0 01-2 2H4a2 2 0 01-2-2V7a2 2 0 012-2M6 9h.1M10 9h.1M14 9h.1M18 9h.1M6 12h.1M10 12h.1M14 12h.1M18 12h.1M8 15h8',
    cursor:'m4 3 16 8-7 2-3 7z',
    hand:'M7 13V5a1.6 1.6 0 113.2 0v6-8a1.6 1.6 0 113.2 0v8-6a1.6 1.6 0 113.2 0v7-4a1.6 1.6 0 113.2 0v7c0 8-9 9-12 5l-5-7c-1-2 1-3 2.5-2.2z',
    wire:'M7 17V9a2 2 0 012-2h8M3 17h5v5H3zM16 2h5v5h-5z',
    undo:'M9 5l-6 6 6 6M3 11h12c4 0 6 2 6 7',redo:'M15 5l6 6-6 6M21 11H9c-4 0-6 2-6 7',
    rotate:'M21 4v6h-6m5.5-1a9 9 0 10.1 6',copy:'M9 9h12v12H9zM5 15H3V3h12v2',
    trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15m-8 4v7m4-7v7',
    edit:'M4 16 16 4a2.8 2.8 0 014 4L8 20l-5 1zm10-10 4 4',
    eye:'M2 12S6 5 12 5s10 7 10 7-4 7-10 7S2 12 2 12M15 12a3 3 0 11-6 0 3 3 0 116 0',
    hidden:'M3 3l18 18M9 5.5Q17 3 22 12l-3 4M6 7l-4 5q6 9 14 6m-7-8q-2 5 5 5',
    measure:'M4 18a10 10 0 1116 0zM12 14l5-6M6 12h1m5-6v1m6 5h-1',
    upload:'M12 16V3m-5 5 5-5 5 5M4 14v6h16v-6',check:'M4 12l5 5L20 6',
    file:'M5 3h9l5 5v13H5zM14 3v6h5M9 14h6m-6 3h4',
    image:'M4 3h16v18H4zM5 17l5-6 4 4 2-2 4 4M15 7h.1',
    pin:'M5 4h14v5l-5 4v3h-4v-3L5 9zM12 16v5',
    bolt:'M14 2 4 14h7l-1 8 10-13h-7z',
    bode:'M3 3v17h18M6 7h5c4 0 4 8 10 8M13 12v1m0 3v1'
  };
  function ico(key,size=18){
    return '<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" stroke="currentColor" stroke-width="'+(key==='grid'?3.4:1.8)+'" fill="'+(['play','pause','cursor'].includes(key)?'currentColor':'none')+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[key]+'"/></svg>';
  }
  // These symbols are shared between the library and the editable schematic.
  function shape(type,closed=false,rot=0){
    if(Devices.get(type))return DeviceArt.symbol({type,rot,id:''});
    if(type==='nmos'||type==='pmos'){
      const n=type==='nmos';
      // S and D trade places for a high-side P device, so both diodes point up here.
      return '<path d="M-60 0H-23M-23-23V23M0-60V-20H-14M0 60V20H-14M-14 0H0V'+(n?'20':'-20')+'"/>'+
        '<path class="mos-channel" d="M-14-25v10m0 10v10m0 10v10"/>'+
        '<path d="'+(n?'M-12 0l9-5v10Z':'M-1 0l-9-5v10Z')+'" stroke="none" fill="currentColor"/>'+
        '<circle cy="'+(n?20:-20)+'" r="2.6" stroke="none" fill="currentColor"/>'+
        '<path class="mos-body" stroke-width="2" d="M0-32H22V-10m-10 0h20M22-10L12 9H32ZM22 9V32H0"/>';
    }
    const circle='<circle r="26" fill="var(--surface)"/>';
    const lines={
      resistor:'M-60 0H-35l6-13 12 26 11-26 12 26 11-26 12 26 6-13H60',
      capacitor:'M-60 0H-8m0-23v46M60 0H8m0-23v46',
      inductor:'M-60 0h20'+('a10 13 0 0 1 20 0'.repeat(4))+'H60',
      ground:'M0 0V16m-20 0h40M-13 24h26M-6 32H6',
      switch:'M-60 0H-26M26 0H60M-18 '+(closed?'0L18 0':'-2L18 -24'),
      diode:'M-60 0h43m0-20v40L17 0zM17-21v42M17 0H60',
      dc:'M-60 0H-8m0-24v48M60 0H9m0-13v26M-25-12h10m-5-5v10',
      sine:'M-14 0C-6-26 6 26 14 0',square:'M-16 8h6V-8H7V8h9',current:'M-14 0h28M4-10l10 10L4 10',lamp:'M-18-18l36 36m0-36-36 36'
    };
    lines.led=lines.diode+'M-4-23l15-15m-10 0h10v10m2 8 15-15m-10 0h10v10';
    if(type==='junction')return '<circle r="5" fill="currentColor" stroke="none"/>';
    if(type==='ammeter'||type==='voltmeter'){
      const letter=type==='ammeter'?'M-10 11 0-12 10 11M-6 3H6':'M-10-11 0 12 10-11';
      return '<path d="M-60 0H-26M26 0H60"/>'+circle+'<path transform="rotate('+(-rot)+')" d="'+letter+'"/>';
    }
    const round=['sine','square','lamp','current'].includes(type);
    const extra=type==='dc'?'<path transform="rotate('+(-rot)+' 22 -12)" d="M17-12h10"/>':
      type==='switch'?'<circle cx="-22" r="4"/><circle cx="22" r="4"/>':'';
    return (round?'<path d="M-60 0H-26M26 0H60"/>'+circle:'')+'<path '+(['sine','square'].includes(type)?'class="upright" ':'')+'d="'+lines[type]+'"/>'+extra;
  }
  function tile(type){
    if(Devices.get(type))return DeviceArt.tile(type);
    if(type==='nmos'||type==='pmos'){
      return '<svg width="52" height="32" viewBox="-42 -31 68 62" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">'+
        '<path d="M-38 0H-18M-18-14V14M5-28V-12H-10M5 28V12H-10M-10-16v7m0 6v6m0 6v7M-10 0H5V'+(type==='nmos'?'12':'-12')+'"/>'+
        '<path stroke="none" fill="currentColor" d="'+(type==='nmos'?'M-9 0L2-6V6Z':'M5 0L-6-6V6Z')+'"/></svg>';
    }
    const vert=['dc','sine','square','current','lamp'].includes(type);
    const box=type==='ground'?'-42 -9 84 54':vert?'-64 -42 128 84':'-64 -39 128 78';
    return '<svg width="52" height="32" viewBox="'+box+'" fill="none" stroke="currentColor" stroke-width="'+(type==='ground'?3.4:4.5)+'" stroke-linecap="round" stroke-linejoin="round"><g>'+shape(type)+'</g></svg>';
  }
  globalThis.Art={ico,shape,tile};
})();

/* Local JPEG metadata writer. Keeps the original JPEG pixel stream, existing
   TIFF offsets and existing capture time/GPS where available. */
(function(root){
  const validPoint=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.abs(p[0])<=90&&Math.abs(p[1])<=180;
  const ascii=s=>Uint8Array.from([...String(s)+'\0'].map(c=>c.charCodeAt(0)&255));
  const pad=n=>String(n).padStart(2,'0');
  function dateText(ms,offset=0){let d=new Date(ms+offset*60000);return d.getUTCFullYear()+':'+pad(d.getUTCMonth()+1)+':'+pad(d.getUTCDate())+' '+pad(d.getUTCHours())+':'+pad(d.getUTCMinutes())+':'+pad(d.getUTCSeconds())}
  function offsetText(n){return (n<0?'-':'+')+pad(Math.floor(Math.abs(n)/60))+':'+pad(Math.abs(n)%60)}
  function locateExif(bytes){
    if(bytes[0]!==255||bytes[1]!==216)throw Error(NE.t("Geen JPEG"));
    let pos=2;
    while(pos+4<=bytes.length){
      let start=pos;if(bytes[pos++]!==255)throw Error(NE.t("Ongeldige JPEG-header"));
      while(bytes[pos]===255)pos++;
      let marker=bytes[pos++];if(marker===218||marker===217)break;if(marker===1||marker>=208&&marker<=215)continue;
      if(pos+2>bytes.length)break;
      let len=bytes[pos]*256+bytes[pos+1],end=pos+len;if(len<2||end>bytes.length)throw Error(NE.t("Ongeldig JPEG-segment"));
      if(marker===225&&len>=8&&bytes[pos+2]===69&&bytes[pos+3]===120&&bytes[pos+4]===105&&bytes[pos+5]===102&&bytes[pos+6]===0&&bytes[pos+7]===0)return {start,end,tiff:bytes.slice(pos+8,end)};
      pos=end;
    }
    return null;
  }
  function tiffWriter(original,meta){
    let initial=original||Uint8Array.of(73,73,42,0,0,0,0,0);
    if(initial.length<8)throw Error(NE.t("Ongeldige EXIF"));
    let le=initial[0]===73&&initial[1]===73,be=initial[0]===77&&initial[1]===77;
    if(!le&&!be)throw Error(NE.t("Ongeldige EXIF-bytevolgorde"));
    let dv=new DataView(initial.buffer,initial.byteOffset,initial.byteLength),u16=o=>dv.getUint16(o,le),u32=o=>dv.getUint32(o,le);
    if(u16(2)!==42)throw Error(NE.t("Ongeldig TIFF-formaat"));
    function readIFD(o){
      if(o===0)return {entries:[],next:0};
      if(o<8||o+2>initial.length)throw Error(NE.t("Ongeldige EXIF-directory"));
      let n=u16(o);if(n>4096||o+2+n*12+4>initial.length)throw Error(NE.t("Ongeldige EXIF-directory"));
      let entries=[];for(let i=0;i<n;i++){let p=o+2+i*12;entries.push({tag:u16(p),type:u16(p+2),count:u32(p+4),raw:initial.slice(p,p+12),offset:p})}
      return {entries,next:u32(o+2+n*12)};
    }
    const find=(ifd,tag)=>ifd.entries.find(e=>e.tag===tag),ptr=(ifd,tag)=>{let e=find(ifd,tag);return e&&e.type===4&&e.count===1?u32(e.offset+8):0};
    function text(ifd,tag){let e=find(ifd,tag);if(!e||e.type!==2||!e.count)return '';let p=e.count<=4?e.offset+8:u32(e.offset+8);if(p+e.count>initial.length)return '';return String.fromCharCode(...initial.slice(p,p+Math.min(e.count,64))).replace(/\0.*$/,'').trim()}
    let ifd0=readIFD(u32(4)),exif=readIFD(ptr(ifd0,0x8769)),gps=readIFD(ptr(ifd0,0x8825));
    let hasDate=/^\d{4}:\d{2}:\d{2} \d{2}:\d{2}:\d{2}$/.test(text(exif,0x9003))&&!text(exif,0x9003).startsWith('0000');
    function hasCoord(ref,coord,letters){let e=find(gps,coord),r=text(gps,ref);if(!letters.includes(r)||!r||!e||e.type!==5||e.count!==3)return false;let p=u32(e.offset+8);return p+24<=initial.length&&[p+4,p+12,p+20].every(o=>u32(o)!==0)}
    let hasGPS=hasCoord(1,2,['N','S'])&&hasCoord(3,4,['E','W']);
    let timeOK=Number.isFinite(meta.time)&&meta.time>0,addDate=!hasDate&&timeOK,addGPS=!hasGPS&&validPoint(meta.location);
    if(!addDate&&!addGPS)return {tiff:original,hasDate,hasGPS,addedDate:false,addedGPS:false};
    let out=Array.from(initial);
    const pack=(n,values)=>{let a=new Uint8Array(n),d=new DataView(a.buffer);for(let [pos,type,v] of values)d[type](pos,v,le);return a};
    const word=n=>pack(2,[[0,'setUint16',n]]),long=n=>pack(4,[[0,'setUint32',n]]);
    function append(a){if(out.length%2)out.push(0);let off=out.length;for(let v of a)out.push(v);return off}
    function entry(tag,type,count,data){let raw=new Uint8Array(12);raw.set(word(tag),0);raw.set(word(type),2);raw.set(long(count),4);raw.set(data.length<=4?data:long(append(data)),8);return {tag,raw}}
    const aEntry=(tag,s)=>{let a=ascii(s);return entry(tag,2,a.length,a)};
    const pointer=(tag,off)=>entry(tag,4,1,long(off));
    const rational=(tag,nums)=>{let a=new Uint8Array(nums.length*8);nums.forEach(([n,d],i)=>{a.set(long(n),i*8);a.set(long(d),i*8+4)});return entry(tag,5,nums.length,a)};
    function writeIFD(old,patch){let keys=new Set(patch.map(e=>e.tag)),es=[...old.entries.filter(e=>!keys.has(e.tag)),...patch].sort((a,b)=>a.tag-b.tag);let a=new Uint8Array(2+es.length*12+4);a.set(word(es.length));es.forEach((e,i)=>a.set(e.raw,2+i*12));a.set(long(old.next),2+es.length*12);return append(a)}
    let top=[];
    if(addDate){let offset=Number.isFinite(meta.offset)?Math.max(-840,Math.min(840,Math.round(meta.offset))):0,dt=dateText(meta.time,offset),patch=[aEntry(0x9003,dt),aEntry(0x9011,offsetText(offset))];if(!text(exif,0x9004))patch.push(aEntry(0x9004,dt));top.push(pointer(0x8769,writeIFD(exif,patch)));if(!text(ifd0,0x0132))top.push(aEntry(0x0132,dt))}
    if(addGPS){let [lat,lon]=meta.location;function dms(v){let deg=Math.floor(Math.abs(v)),m=(Math.abs(v)-deg)*60,min=Math.floor(m);return [[deg,1],[min,1],[Math.round((m-min)*60*1000000),1000000]]}
      let patch=[entry(0,1,4,Uint8Array.of(2,3,0,0)),aEntry(1,lat<0?'S':'N'),rational(2,dms(lat)),aEntry(3,lon<0?'W':'E'),rational(4,dms(lon))];
      if(addDate){let d=new Date(meta.time);patch.push(rational(7,[[d.getUTCHours(),1],[d.getUTCMinutes(),1],[d.getUTCSeconds(),1]]),aEntry(29,dateText(meta.time,0).slice(0,10)))}
      top.push(pointer(0x8825,writeIFD(gps,patch)));
    }
    let off=writeIFD(ifd0,top),result=Uint8Array.from(out);result.set(long(off),4);
    if(result.length>65527)throw Error(NE.t("EXIF-segment te groot"));
    return {tiff:result,hasDate:hasDate||addDate,hasGPS:hasGPS||addGPS,addedDate:addDate,addedGPS:addGPS};
  }
  function embedJpeg(bytes,meta={}){
    let found=locateExif(bytes),r=tiffWriter(found?.tiff||null,meta);
    if(!r.addedDate&&!r.addedGPS)return {...r,bytes};
    let len=r.tiff.length+8,segment=new Uint8Array(len+2);segment.set([255,225,len>>8,len&255,69,120,105,102,0,0]);segment.set(r.tiff,10);
    // Keep JFIF/APP0 first if present; append EXIF at its original position or directly after SOI/JFIF.
    let begin=found?.start??2,end=found?.end??2;
    if(!found&&bytes[2]===255&&bytes[3]===224&&bytes.length>=6){let size=bytes[4]*256+bytes[5];if(size>=2&&size+4<=bytes.length)begin=end=size+4}
    let joined=new Uint8Array(begin+segment.length+bytes.length-end);joined.set(bytes.slice(0,begin));joined.set(segment,begin);joined.set(bytes.slice(end),begin+segment.length);return {...r,bytes:joined};
  }
  async function toJpeg(blob){let u=URL.createObjectURL(blob);try{let im=new Image();await new Promise((ok,no)=>{im.onload=ok;im.onerror=()=>no(Error(NE.t("Foto kon niet worden geopend")));im.src=u});let c=document.createElement('canvas');c.width=im.naturalWidth||im.width;c.height=im.naturalHeight||im.height;let g=c.getContext('2d');if(!g)throw Error(NE.t("Foto te groot voor verwerking"));g.drawImage(im,0,0);return await new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no(Error(NE.t("Foto kon niet worden omgezet"))),'image/jpeg',.95));}finally{URL.revokeObjectURL(u)}}
  async function prepare(blob,meta){let bytes=new Uint8Array(await blob.arrayBuffer()),converted=false,r;try{r=embedJpeg(bytes,meta)}catch(e){let jpeg=await toJpeg(blob);r=embedJpeg(new Uint8Array(await jpeg.arrayBuffer()),meta);converted=true}
    let name='Nature-'+(Number.isFinite(meta.time)?new Date(meta.time).toISOString().slice(0,19).replace(/[-:]/g,'').replace('T','-'):Date.now())+'.jpg';
    return {file:new File([r.bytes],name,{type:'image/jpeg',lastModified:Number.isFinite(meta.time)?meta.time:Date.now()}),converted,hasDate:r.hasDate,hasGPS:r.hasGPS,addedDate:r.addedDate,addedGPS:r.addedGPS};
  }
  root.NaturePhoto={embedJpeg,prepare};
})(globalThis);

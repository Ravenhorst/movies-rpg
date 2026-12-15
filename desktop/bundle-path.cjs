const path=require('node:path');
function resolveBundlePath(root,href){
  try{
    const url=new URL(href);
    if(url.protocol!=='movies-rpg:'||url.host!=='bundle'||url.username||url.password)return null;
    const name=decodeURIComponent(url.pathname);
    if(/[\\:\x00]/.test(name)||name.split('/').includes('..'))return null;
    const file=path.resolve(root,'.'+name);
    const relative=path.relative(root,file);
    if(relative==='..'||relative.startsWith('..'+path.sep)||path.isAbsolute(relative))return null;
    return relative?file:path.join(root,'index.html');
  }catch{return null;}
}
module.exports={resolveBundlePath};

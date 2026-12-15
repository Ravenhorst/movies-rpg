// Convert DOM pointer coordinates to Babylon's screen-coordinate convention.
// Babylon divides input by hardwareScalingLevel internally; match the actual render buffer
// even when browser zoom, DPR, resizing or quality settings change its size.
export function pickingCoordinates(cursor,rect,renderWidth,renderHeight,hardwareScaling){
  if(!cursor||rect.width<=0||rect.height<=0||renderWidth<=0||renderHeight<=0||hardwareScaling<=0)return null;
  const u=(cursor.x-rect.left)/rect.width,v=(cursor.y-rect.top)/rect.height;
  if(!Number.isFinite(u)||!Number.isFinite(v)||u<0||u>1||v<0||v>1)return null;
  return {x:u*renderWidth*hardwareScaling,y:v*renderHeight*hardwareScaling};
}

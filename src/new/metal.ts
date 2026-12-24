// Lights the struck back of the player. The relief map holds the slope of the
// metal in red and green, and how high or recessed each spot is in blue.
// scripts/coin/index.html makes the map.

const VERTEX = `attribute vec2 p; varying vec2 uv;
void main() { uv = vec2(p.x * .5 + .5, .5 - p.y * .5); gl_Position = vec4(p, 0., 1.); }`;

const FRAGMENT = `precision highp float;
varying vec2 uv; uniform sampler2D map; uniform vec2 turn; uniform vec3 tint;
float band(float x,float a,float b,float s){return smoothstep(a-s,a+s,x)*(1.-smoothstep(b-s,b+s,x));}
// The room: tall windows left and right, a skylight, a dark floor.
float room(vec3 r){
  float az=atan(r.x,r.z), el=asin(clamp(r.y,-1.,1.));
  float l=.50+.22*el;
  l+=.90*band(az,-1.05,-.38,.20)*band(el,-.75,1.1,.35);
  l+=.60*band(az,.30,.62,.16)*band(el,-.6,1.2,.35);
  l+=.75*smoothstep(.55,1.15,el);
  l-=.24*band(az,-.20,.10,.18);
  l-=.30*smoothstep(-.35,-1.0,el);
  return max(l,.02);
}
void main(){
  vec4 t=texture2D(map,uv);
  vec2 s=(t.rg*255.-128.)/127.; s=sign(s)*s*s*3.2;
  vec3 n=normalize(vec3(s.x,s.y,1.));
  vec3 v=normalize(vec3((.5-uv.x)*.62,(uv.y-.5)*.8,1.));
  vec3 r=reflect(-v,n);
  float cx=cos(turn.x),sx=sin(turn.x),cy=cos(turn.y),sy=sin(turn.y);
  r=vec3(r.x,r.y*cx+r.z*sx,-r.y*sx+r.z*cx);
  r=vec3(r.x*cy+r.z*sy,r.y,-r.x*sy+r.z*cy);
  float l=room(r);
  float cavity=t.b;                       // 0 deep recess, .5 field, 1 high point
  float worn=smoothstep(.42,.80,cavity);
  float tarnish=smoothstep(.50,.12,cavity);
  l=mix(l*.80,l*1.12+.05,worn);
  vec3 metal=mix(vec3(.90,.93,1.),tint,.30);
  vec3 c=l*metal;
  c=mix(c,l*vec3(.17,.165,.19),tarnish*.86);
  c=c/(1.+.18*c); c=pow(c,vec3(.80));
  gl_FragColor=vec4(c,1.);
}`;

export type Paint = (turnX: number, turnY: number, tint: [number, number, number]) => void;

/** Sets up the canvas. Returns null when WebGL isn't available. */
export function strike(canvas: HTMLCanvasElement, relief: TexImageSource): Paint | null {
  const gl = canvas.getContext('webgl', { preserveDrawingBuffer: true });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.bindAttribLocation(program, 0, 'p');
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, relief);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  const turn = gl.getUniformLocation(program, 'turn');
  const tintAt = gl.getUniformLocation(program, 'tint');
  return (turnX, turnY, tint) => {
    gl.uniform2f(turn, turnX, turnY);
    gl.uniform3fv(tintAt, tint);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}

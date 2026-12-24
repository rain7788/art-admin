/**
 * 星空：星星迎面缓缓驶来，身后是很淡的星云；需要时在前景画一条数据曲线
 *
 * 能耗控制：
 * - 星星的位置只上传一次，移动由顶点着色器按时间推算，处理器开销与数量无关
 * - 星云很慢，预先画进两张小图，每隔几秒重画一张并缓慢交叠，每帧只做取样
 * - 画布只需覆盖实际显示的高度，画面跟随显示器刷新率，不设帧率上限
 *
 * 文档站首页有一份副本 docs/.vitepress/theme/utils/starfield.ts，修改时一并同步
 *
 * @module utils/ui/starfield
 */

export interface SkyPoint {
  /** 曲线高度，0 ~ 1，相对画面高度 */
  level: number
  /** 0 灰蓝 → 0.5 灰青 → 1 浅沙色 */
  heat: number
}

export interface SkyScene {
  /** 画面高度（CSS 像素），从画布顶部算起；缺省为整个画布 */
  height?: number
  /** 前进速度，默认 0.55 */
  speed?: number
  /** 星星数量占总数的比例，0 ~ 1 */
  density?: number
  /** 星云强度，0 ~ 1 */
  nebula?: number
  /** 消失点：横向为画布宽度的比例，纵向为窗口高度的比例（从顶部算起） */
  origin?: [number, number]
  /** 横向从哪里到哪里逐渐安静下来（画布宽度的比例，可从右往左），用于文字和表单所在的一侧 */
  quiet?: [number, number]
  /** 底部融入页面底色的高度（CSS 像素） */
  fade?: number
  /** 顶部融入页面底色的高度（CSS 像素） */
  fadeTop?: number
  /** 数据曲线：横坐标 x（0 ~ 1）与时间 t（秒）对应的高度；缺省时不画 */
  at?: (x: number, t: number) => SkyPoint
  /** 曲线走到新形状的速度（每秒），默认 5 */
  rate?: number
}

export interface SkyPulse {
  /** 落点横坐标，0 ~ 1 */
  x: number
  /** 是否为失败：灰玫红 */
  bad?: boolean
  /** 向外飞走，用于表示被取走 */
  out?: boolean
  power?: number
}

/** 星星循环的纵深 */
const FAR = 12
/** 曲线取样数 */
const SAMPLES = 256
/** 曲线绘制的分段数，由样条补足圆滑度 */
const SEGMENTS = 640
const MAX_PULSES = 6
/** 星云小图的高度与重画间隔（秒） */
const NEBULA_HEIGHT = 256
const NEBULA_PERIOD = 4
/** 流星飞行时长（秒） */
const FLIGHT = 0.8

const QUAD_VS = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`

const NEBULA_FS = `#version 300 es
precision highp float;
uniform vec2 uRes;uniform float uT;out vec4 o;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
void main(){
  vec2 p=gl_FragCoord.xy/uRes.y-.5;
  vec2 q=vec2(fbm(p*1.5+uT*.022),fbm(p*1.5+vec2(5.2,1.3)-uT*.017));
  float f=fbm(p*1.7+q*1.9+vec2(uT*.012,0.));
  // 三个通道各存一层云的浓度，颜色在合成时再定
  o=vec4(smoothstep(.36,.86,f),smoothstep(.40,.86,q.x),smoothstep(.50,.90,f*.55+q.y*.55),1);
}`

const SKY_FS = `#version 300 es
precision highp float;
uniform sampler2D uA,uB;uniform vec2 uC;uniform vec3 uBg;
uniform float uMix,uH,uUnit,uW,uAmt,uWarp,uDay,uAlert;uniform vec2 uQuiet;out vec4 o;
float hush(float x){float k=clamp((x-uQuiet.x)/(uQuiet.y-uQuiet.x),0.,1.);return k*k*(3.-2.*k);}
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){
  vec2 px=vec2(gl_FragCoord.x,gl_FragCoord.y-uH),d=(px-uC)/uUnit;
  vec2 uv=vec2(px.x/uW,1.+px.y/uUnit);
  uv-=d*vec2(uUnit/uW,1)*uWarp*.28;
  vec3 k=mix(texture(uA,uv).rgb,texture(uB,uv).rgb,uMix);
  float r2=dot(d,d),quiet=1.-hush(px.x/uW);
  vec3 c;
  if(uDay<.5){
    c=uBg*(1.-.22*uAmt);
    c+=vec3(.030,.200,.125)*pow(k.r,1.35)*uAmt;
    c+=vec3(.020,.115,.120)*pow(k.g,1.3)*uAmt;
    c+=vec3(.180,.340,.225)*k.b*k.b*k.b*.75*uAmt;
    c*=1.-.40*smoothstep(.2,1.5,r2);
    c+=vec3(.060,.190,.115)*exp(-r2*7.)*(.08*uAmt+uWarp*.55);
    c+=vec3(.200,.050,.060)*exp(-r2*3.)*uAlert*.5;
    c=mix(uBg,c,.28+.72*quiet);
  }else{
    c=uBg;
    c=mix(c,vec3(.70,.88,.76),pow(k.r,1.25)*.46*uAmt);
    c=mix(c,vec3(.79,.90,.86),pow(k.g,1.35)*.36*uAmt);
    c=mix(c,vec3(1),exp(-r2*6.)*(.16+uWarp*.4));
    c=mix(c,vec3(.93,.80,.80),exp(-r2*3.)*uAlert*.6);
    c=mix(uBg,c,.25+.75*quiet);
  }
  o=vec4(c+(h(gl_FragCoord.xy)-.5)/200.,1);
}`

const STAR_VS = `#version 300 es
layout(location=0) in vec4 aS;layout(location=1) in vec4 aC;
uniform vec2 uRes,uC,uQuiet;uniform float uH,uUnit,uCam,uLen,uPx,uT,uCalm,uDay,uCount,uAlert;
out vec2 vP;out float vL,vW,vA;out vec3 vC;
float hush(float x){float k=clamp((x-uQuiet.x)/(uQuiet.y-uQuiet.x),0.,1.);return k*k*(3.-2.*k);}
void main(){
  vec2 k=vec2(gl_VertexID&1,(gl_VertexID>>1)*2-1);
  float z=mod(aS.z-uCam,${FAR}.)+.12;
  vec2 hp=aS.xy/z*uUnit+uC,tp=aS.xy/(z+uLen)*uUnit+uC,d=hp-tp;
  float l=length(d);d=l>.01?d/l:vec2(1,0);
  float w=max(aS.w/z*uUnit,uPx*.8)*(1.+uDay*.9),g=w*3.2;
  float a=smoothstep(0.,.3,1.-z/${FAR}.)*smoothstep(.12,.6,z)*aC.a*(1.-smoothstep(uCount*.94-1.,uCount,float(gl_InstanceID)));
  a*=mix(1.,.68+.32*sin(uT*(.8+aS.w*260.)+aS.z*40.),uCalm)*(1.-.93*hush(hp.x/uRes.x));
  // 穿梭时线条变长，相应压暗，避免刺眼
  a*=mix(.52,1.,uCalm);
  // 亮色主题里是更大更柔的光点
  if(uDay>.5)a*=mix(1.,mix(1.15,.70*step(.40,fract(aS.z*7.3)),1.-step(.99,aC.r)),uCalm);
  vP=vec2(mix(-g,l+g,k.x),k.y*g);vL=l;vW=w;vA=a;
  vC=mix(aC.rgb,vec3(.88,.58,.58),uAlert*.7);
  vec2 pos=mix(tp-d*g,hp+d*g,k.x)+vec2(-d.y,d.x)*k.y*g+vec2(0,uH);
  // 看不见的星不进入光栅化
  gl_Position=a<.004?vec4(2,2,0,1):vec4(pos/(uRes*.5)-1.,0,1);
}`

const STAR_FS = `#version 300 es
precision highp float;
in vec2 vP;in float vL,vW,vA;in vec3 vC;uniform float uDay;out vec4 o;
void main(){
  float x=clamp(vP.x,0.,vL),d=length(vec2(vP.x-x,vP.y));
  float i=smoothstep(vW,vW*.25,d)+exp(-d*d/(vW*vW*2.4))*.5;
  float t=vL>2.?pow(x/vL,1.5):1.,k=clamp(i*t*vA*.95,0.,1.);
  o=uDay>.5?vec4(vC*k*.8,k*.8):vec4(vC*i*t*vA*1.3,0);
}`

/** 流星与落点：每个实例由头、尾两点决定 */
const METEOR_VS = `#version 300 es
uniform vec4 uM[${MAX_PULSES * 2}],uMC[${MAX_PULSES * 2}];uniform vec2 uRes;uniform float uH;
out vec2 vP;out float vL,vW,vA;out vec3 vC;
void main(){
  vec4 m=uM[gl_InstanceID],c=uMC[gl_InstanceID];
  vec2 k=vec2(gl_VertexID&1,(gl_VertexID>>1)*2-1),d=m.xy-m.zw;
  float l=length(d),w=fract(c.a)*10.,g=w*3.2;d=l>.01?d/l:vec2(1,0);
  vP=vec2(mix(-g,l+g,k.x),k.y*g);vL=l;vW=w;vA=floor(c.a)/100.;vC=c.rgb;
  gl_Position=vec4((mix(m.zw-d*g,m.xy+d*g,k.x)+vec2(-d.y,d.x)*k.y*g+vec2(0,uH))/(uRes*.5)-1.,0,1);
}`

/** 曲线：uPass 0 为下方的淡色面，1 为线 */
const CURVE_VS = `#version 300 es
uniform sampler2D uCurve;uniform vec2 uRes;uniform float uTop,uH,uPx,uPass;
out float vV,vY,vH;
vec2 at(float s){
  float u=clamp(s,0.,1.)*${SAMPLES - 1}.,i=floor(u),f=u-i,g=1.-f;int n=int(i);
  #define T(k) texelFetch(uCurve,ivec2(clamp(n+k,0,${SAMPLES - 1}),0),0).rg
  return (T(-1)*g*g*g+T(0)*(4.-6.*f*f+3.*f*f*f)+T(1)*(4.-6.*g*g+3.*g*g*g)+T(2)*f*f*f)/6.;}
void main(){
  float s=float(gl_VertexID>>1)/${SEGMENTS}.,side=float(gl_VertexID&1),e=.5/${SEGMENTS}.;
  vec2 c=at(s),p=vec2(s*uRes.x,c.x*uTop);
  if(uPass<.5){vY=(1.-side)*c.x;p.y*=side;vV=c.x;}
  else{vec2 t=normalize(vec2(e*2.*uRes.x,(at(s+e).x-at(s-e).x)*uTop));vV=(side*2.-1.)*5.*uPx;p+=vec2(-t.y,t.x)*vV;vV/=uPx;}
  vH=c.y;gl_Position=vec4((p+vec2(0,uH-uTop))/(uRes*.5)-1.,0,1);
}`

const CURVE_FS = `#version 300 es
precision highp float;
in float vV,vY,vH;uniform float uPass,uDay,uShow;out vec4 o;
void main(){
  vec3 c=mix(vec3(.40,.58,.50),vec3(.44,.78,.60),smoothstep(0.,.5,vH));
  // 热端是丹橙点睛色，取值同管理端 --art-spark 的深、浅两套
  c=mix(c,vec3(.961,.525,.180),smoothstep(.62,1.,vH));
  float a;
  if(uPass<.5)a=.17*exp(-vY*4.2)*smoothstep(0.,.10,vV-vY);
  else a=smoothstep(1.35,.35,abs(vV))*.85+exp(-vV*vV*.22)*.13*smoothstep(5.,3.,abs(vV));
  if(uDay>.5){c=mix(vec3(.24,.57,.42),vec3(.878,.373,.0),smoothstep(.62,1.,vH));a*=1.1;}
  a*=uShow;o=vec4(c*a,a);
}`

const FADE_FS = `#version 300 es
precision highp float;
uniform vec3 uBg;uniform vec2 uFade;out vec4 o;
void main(){float k=clamp((gl_FragCoord.y-uFade.x)/(uFade.y-uFade.x),0.,1.),a=1.-k*k*(3.-2.*k);o=vec4(uBg*a,a);}`

/** 星体颜色：以柔和的灰白为主，少量低饱和的绿、蓝与丹橙 */
const TINTS = [
  [0.86, 0.91, 0.93],
  [0.86, 0.91, 0.93],
  [0.74, 0.83, 0.87],
  [0.56, 0.8, 0.66],
  [0.6, 0.71, 0.84],
  [0.98, 0.66, 0.4]
]

/** 亮色主题：白色光点，点缀灰绿、丹橙与灰蓝 */
const DAY_TINTS = [
  [1, 1, 1],
  [1, 1, 1],
  [0.28, 0.56, 0.42],
  [0.88, 0.48, 0.24],
  [0.44, 0.57, 0.72]
]

/** 是否由处理器模拟渲染；这时动画会明显拖慢整机，只适合显示静态画面 */
let software: boolean | undefined
export const isSoftwareRendering = (): boolean => (software ??= detectSoftwareRendering())

const detectSoftwareRendering = (): boolean => {
  const gl = document.createElement('canvas').getContext('webgl2')
  if (!gl) return true
  const info = gl.getExtension('WEBGL_debug_renderer_info')
  const renderer = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER))
  gl.getExtension('WEBGL_lose_context')?.loseContext()
  return /swiftshader|llvmpipe|softpipe|basic render|software/i.test(renderer)
}

type ProgramName = 'nebula' | 'sky' | 'star' | 'meteor' | 'curve' | 'fade'

export class Starfield {
  /** 画布像素密度上限 */
  maxDpr = 1.5
  /** 每隔几次屏幕刷新画一帧；1 为跟随显示器 */
  stride = 1
  /** 连续多帧明显超出预算时触发 */
  onSlow?: () => void

  private gl: WebGL2RenderingContext
  private programs: Record<ProgramName, WebGLProgram>
  private uniforms = new Map<
    WebGLProgram,
    Map<string, { location: WebGLUniformLocation | null; values: number[] }>
  >()
  private stars: Record<'night' | 'day', WebGLVertexArrayObject>
  private empty: WebGLVertexArrayObject
  private nebulae: { texture: WebGLTexture; framebuffer: WebGLFramebuffer }[]
  private nebulaWidth = 0
  /** 当前显示到第几段星云 */
  private nebulaStep = -1
  private curveTexture: WebGLTexture
  private curve = new Float32Array(SAMPLES * 2)
  private isDay = false
  private background = [0, 0, 0]
  private scene: SkyScene | null = null
  private state = {
    height: 0,
    speed: 0,
    density: 1,
    nebula: 1,
    x: 0.5,
    y: 0.5,
    quietFrom: 2,
    quietTo: 3,
    fade: 0,
    fadeTop: 0,
    curve: 0,
    alert: 0
  }
  private pulses: (Required<SkyPulse> & { age: number; landed: boolean })[] = []
  private pointer = [0, 0]
  private drift = [0, 0]
  private camera = 0
  private time = 20 + Math.random() * 40
  private raf = 0
  private last = 0
  private skipped = 0
  /** 正在滑停：速度降到零后停止绘制 */
  private braking = false
  /** 最近的刷新间隔，用于得到显示器的实际节拍 */
  private beats: number[] = []
  private slowRounds = 0

  constructor(
    private canvas: HTMLCanvasElement,
    /** 星星总数 */
    private count = 3000
  ) {
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      powerPreference: 'low-power'
    })
    if (!gl) throw new Error('WebGL2 不可用')
    this.gl = gl
    this.programs = {
      nebula: this.link(QUAD_VS, NEBULA_FS),
      sky: this.link(QUAD_VS, SKY_FS),
      star: this.link(STAR_VS, STAR_FS),
      meteor: this.link(METEOR_VS, STAR_FS),
      curve: this.link(CURVE_VS, CURVE_FS),
      fade: this.link(QUAD_VS, FADE_FS)
    }
    // 两张星云图分别固定在 0、1 号纹理单元
    gl.useProgram(this.programs.sky)
    gl.uniform1i(gl.getUniformLocation(this.programs.sky, 'uB'), 1)
    this.empty = gl.createVertexArray()!
    this.stars = { night: this.createStars(TINTS), day: this.createStars(DAY_TINTS) }
    this.nebulae = [0, 1].map(() => ({
      texture: this.createTexture(gl.LINEAR),
      framebuffer: gl.createFramebuffer()!
    }))
    this.curveTexture = this.createTexture(gl.NEAREST)
  }

  get running() {
    return this.raf !== 0
  }

  /** 明暗与页面底色；底色取自画布的 CSS 背景，保证与页面无缝衔接 */
  setTheme(day: boolean) {
    this.isDay = day
    const rgb = getComputedStyle(this.canvas).backgroundColor.match(/[\d.]+/g)
    this.background = (rgb ?? ['0', '0', '0']).slice(0, 3).map((v) => Number(v) / 255)
  }

  /** 切换画面；首次设置时直接就位，之后平滑过渡 */
  setScene(scene: SkyScene, instant = !this.scene) {
    this.scene = scene
    if (instant) this.advance(Infinity)
  }

  /** 立即设定当前速度，随后按惯性回到画面的速度 */
  jump(speed: number) {
    this.state.speed = Math.max(this.state.speed, speed)
  }

  /** 一颗流星落到曲线上，表示一次事件；没有曲线时，失败让星空短暂泛红 */
  pulse({ x, bad = false, out = false, power = 1 }: SkyPulse) {
    if (!this.scene?.at) {
      if (bad) this.state.alert = Math.min(1, power)
      return
    }
    this.pulses.push({ x, bad, out, power, age: 0, landed: false })
    if (this.pulses.length > MAX_PULSES) this.pulses.shift()
  }

  /** 指针位置（-1 ~ 1），用于消失点视差 */
  point(x: number, y: number) {
    this.pointer = [x, y]
  }

  resize() {
    const { canvas } = this
    const dpr = Math.min(window.devicePixelRatio || 1, this.maxDpr)
    const width = Math.round(canvas.clientWidth * dpr)
    const height = Math.round(canvas.clientHeight * dpr)
    if (!width || !height || (canvas.width === width && canvas.height === height)) return
    canvas.width = width
    canvas.height = height
    // 改变尺寸会清空画布，立即补画
    this.render(0)
  }

  start() {
    this.braking = false
    if (this.raf) return
    this.last = 0
    this.beats = []
    this.slowRounds = 0
    const tick = (now: number) => {
      this.raf = requestAnimationFrame(tick)
      if (++this.skipped < this.stride) return
      this.skipped = 0
      const elapsed = this.last ? now - this.last : 0
      this.last = now
      this.watch(elapsed)
      this.render(Math.min(0.05, elapsed / 1000))
      if (this.braking && this.state.speed < 0.006 && !this.pulses.length) this.stop()
    }
    this.raf = requestAnimationFrame(tick)
  }

  /** 慢慢滑停，停稳后不再绘制 */
  rest() {
    this.braking = true
  }

  stop() {
    cancelAnimationFrame(this.raf)
    this.raf = 0
  }

  destroy() {
    this.stop()
    this.gl.getExtension('WEBGL_lose_context')?.loseContext()
  }

  /** 渲染一帧；dt 为 0 时输出静态画面 */
  render(dt: number) {
    const { gl, canvas, state, scene } = this
    if (!scene || !canvas.width || !canvas.clientWidth) return
    this.time += dt
    this.advance(dt)

    const width = canvas.width
    const height = canvas.height
    const dpr = width / canvas.clientWidth
    const top = Math.max(1, Math.min(height, Math.round(state.height * dpr)))
    // 星空按窗口大小布置，画布只是其中一段，高度变化时星星不会缩放
    const unit = Math.max(480, window.innerHeight) * dpr
    const center = [
      (state.x + this.drift[0] * 0.6) * width,
      -(state.y - this.drift[1]) * unit
    ] as const
    const warp = Math.min(1, Math.max(0, (state.speed - 2) / 11))
    const day = this.isDay ? 1 : 0
    const mix = this.updateNebula(width / unit)

    gl.viewport(0, 0, width, height)
    gl.disable(gl.BLEND)
    gl.disable(gl.SCISSOR_TEST)
    if (top < height) {
      gl.clearColor(this.background[0], this.background[1], this.background[2], 1)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.enable(gl.SCISSOR_TEST)
      gl.scissor(0, height - top, width, top)
    }
    gl.bindVertexArray(this.empty)

    const sky = this.use('sky')
    this.nebulae.forEach(({ texture }, i) => {
      gl.activeTexture(gl.TEXTURE0 + i)
      gl.bindTexture(gl.TEXTURE_2D, texture)
    })
    gl.activeTexture(gl.TEXTURE0)
    sky('uMix', mix)
    sky('uH', height)
    sky('uW', width)
    sky('uUnit', unit)
    sky('uC', ...center)
    sky('uBg', this.background[0], this.background[1], this.background[2])
    sky('uAmt', state.nebula)
    sky('uWarp', warp)
    sky('uDay', day)
    sky('uAlert', state.alert)
    sky('uQuiet', state.quietFrom, state.quietTo)
    gl.drawArrays(gl.TRIANGLES, 0, 3)

    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    const visible = Math.min(this.count, Math.round(this.count * state.density))
    const star = this.use('star')
    star('uDay', day)
    star('uRes', width, height)
    star('uC', ...center)
    star('uH', height)
    star('uUnit', unit)
    star('uCam', this.camera)
    star('uLen', state.speed * 0.11 + warp * warp * 1.6)
    star('uPx', dpr)
    star('uT', this.time)
    star('uCalm', 1 - warp)
    star('uCount', visible)
    star('uAlert', state.alert)
    star('uQuiet', state.quietFrom, state.quietTo)
    gl.bindVertexArray(this.isDay ? this.stars.day : this.stars.night)
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, visible)
    gl.bindVertexArray(this.empty)

    for (const [size, atTop] of [
      [state.fade, false],
      [state.fadeTop, true]
    ] as const) {
      if (size > 1) this.drawFade(Math.min(top, Math.round(size * dpr)), atTop, height, top)
    }

    if (state.curve > 0.01) this.drawCurve(width, height, top, dpr, day)
    if (this.pulses.length) this.drawPulses(width, height, top, dpr, day)
  }

  /** 画面边缘渐隐到页面底色 */
  private drawFade(band: number, atTop: boolean, height: number, top: number) {
    const { gl, canvas } = this
    const base = atTop ? height - band : height - top
    gl.enable(gl.SCISSOR_TEST)
    gl.scissor(0, base, canvas.width, band)
    const fade = this.use('fade')
    fade('uBg', this.background[0], this.background[1], this.background[2])
    fade('uFade', atTop ? height : base, atTop ? base : base + band)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.scissor(0, height - top, canvas.width, top)
  }

  private drawCurve(width: number, height: number, top: number, dpr: number, day: number) {
    const { gl } = this
    const curve = this.use('curve')
    gl.bindTexture(gl.TEXTURE_2D, this.curveTexture)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, SAMPLES, 1, 0, gl.RG, gl.FLOAT, this.curve)
    curve('uRes', width, height)
    curve('uTop', top)
    curve('uH', height)
    curve('uPx', dpr)
    curve('uDay', day)
    curve('uShow', this.state.curve)
    for (const pass of [0, 1]) {
      curve('uPass', pass)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, SEGMENTS * 2 + 2)
    }
  }

  private drawPulses(width: number, height: number, top: number, dpr: number, day: number) {
    const { gl, pulses } = this
    const points: number[] = []
    const colors: number[] = []
    const add = (head: number[], tail: number[], size: number, alpha: number, bad: boolean) => {
      points.push(...head, ...tail)
      const color = bad ? [0.86, 0.55, 0.56] : day ? [0.2, 0.5, 0.36] : [0.84, 0.92, 0.92]
      // 透明度取整数位、粗细取小数位，合并在一个分量里
      colors.push(
        ...color,
        Math.round(Math.max(0, alpha) * 100) + Math.min(0.99, (size * dpr) / 10)
      )
    }
    for (const { x, age, power, bad, out } of pulses) {
      const level = this.curve[Math.round(Math.min(1, Math.max(0, x)) * (SAMPLES - 1)) * 2]
      const end = [x * width, level * top - top]
      const side = x < 0.5 ? 1 : -1
      const reach = 300 * dpr
      const along = (k: number) => [
        end[0] + side * (out ? -0.5 : 1) * reach * k,
        end[1] + reach * 0.72 * k
      ]
      const p = Math.min(1, age / FLIGHT)
      const k = out ? p * p : (1 - p) * (1 - p * 0.35)
      const tail = out ? Math.max(0, k - 0.16 - p * 0.1) : k + 0.34 * Math.sin(Math.PI * p) ** 0.8
      add(along(k), along(tail), 1.15, Math.min(1, Math.sin(Math.PI * p) * 1.5) * power, bad)
      // 落点亮起后缓缓暗下
      const rest = age - (out ? 0 : FLIGHT * 0.94)
      if (rest > 0) add(end, end, 2.6, Math.exp(-rest * 2.8) * 0.9 * power, bad)
    }
    const meteor = this.use('meteor')
    gl.uniform4fv(meteor.at('uM'), points)
    gl.uniform4fv(meteor.at('uMC'), colors)
    meteor('uRes', width, height)
    meteor('uH', height)
    meteor('uDay', day)
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, points.length / 4)
  }

  /** 按需重画星云，返回两张图的混合比例 */
  private updateNebula(aspect: number) {
    const { gl } = this
    const progress = this.time / NEBULA_PERIOD
    const step = Math.floor(progress)
    const width = Math.max(64, Math.min(1024, Math.round((aspect * NEBULA_HEIGHT) / 32) * 32))
    const all = width !== this.nebulaWidth || Math.abs(step - this.nebulaStep) > 1
    // 偶数段画在第一张，奇数段画在第二张；每次只替换已经完全淡出的一张
    const stale = all ? [step, step + 1] : step !== this.nebulaStep ? [step + 1] : []
    if (stale.length) {
      gl.disable(gl.BLEND)
      gl.disable(gl.SCISSOR_TEST)
      gl.viewport(0, 0, width, NEBULA_HEIGHT)
      gl.bindVertexArray(this.empty)
      for (const index of stale) {
        const { texture, framebuffer } = this.nebulae[index % 2]
        if (all) {
          gl.bindTexture(gl.TEXTURE_2D, texture)
          gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            gl.RGB10_A2,
            width,
            NEBULA_HEIGHT,
            0,
            gl.RGBA,
            gl.UNSIGNED_INT_2_10_10_10_REV,
            null
          )
        }
        gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer)
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0)
        const nebula = this.use('nebula')
        nebula('uRes', width, NEBULA_HEIGHT)
        nebula('uT', index * NEBULA_PERIOD)
        gl.drawArrays(gl.TRIANGLES, 0, 3)
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      this.nebulaWidth = width
      this.nebulaStep = step
    }
    const k = progress - step
    return step % 2 ? 1 - k : k
  }

  private advance(dt: number) {
    const { scene, state, curve } = this
    if (!scene) return
    const ease = (rate: number) => 1 - Math.exp(-dt * rate)
    const follow = (key: keyof typeof state, target: number, rate: number) =>
      (state[key] += (target - state[key]) * ease(rate))
    const speed = this.braking ? 0 : (scene.speed ?? 0.55)
    const [x, y] = scene.origin ?? [0.5, 0.5]
    const [from, to] = scene.quiet ?? [2, 3]
    // 加速干脆、减速绵长
    follow('speed', speed, speed > state.speed ? 3.4 : 1.7)
    follow('height', scene.height ?? this.canvas.clientHeight, 9)
    follow('density', scene.density ?? 1, 3)
    follow('nebula', scene.nebula ?? 1, 3)
    follow('x', x, 2.6)
    follow('y', y, 2.6)
    follow('quietFrom', from, 3)
    follow('quietTo', to, 3)
    follow('fade', scene.fade ?? 0, 6)
    follow('fadeTop', scene.fadeTop ?? 0, 6)
    follow('curve', scene.at ? 1 : 0, 5)
    if (scene.at || state.curve > 0.01) {
      const k = ease(scene.rate ?? 5)
      for (let i = 0; i < SAMPLES; i++) {
        const point = scene.at?.(i / (SAMPLES - 1), this.time) ?? { level: 0, heat: 0 }
        curve[i * 2] += (point.level - curve[i * 2]) * k
        curve[i * 2 + 1] += (point.heat - curve[i * 2 + 1]) * k
      }
    }
    if (!Number.isFinite(dt)) return
    this.camera = (this.camera + state.speed * dt) % FAR
    state.alert *= Math.exp(-dt * 1.9)
    for (const i of [0, 1]) this.drift[i] += (this.pointer[i] * 0.04 - this.drift[i]) * ease(2.2)
    for (const pulse of this.pulses) pulse.age += dt
    this.pulses = this.pulses.filter((pulse) => pulse.age < FLIGHT + 1.6)
  }

  /** 以显示器自身的刷新间隔为基准判断是否掉帧，任何刷新率都适用 */
  private watch(elapsed: number) {
    if (!elapsed || elapsed > 250) return
    this.beats.push(elapsed)
    if (this.beats.length < 90) return
    const beats = this.beats.splice(0).sort((a, b) => a - b)
    const beat = beats[Math.floor(beats.length * 0.1)]
    const late = beats.filter((v) => v > beat * 1.6).length / beats.length
    // 连续三个周期有四成以上的帧迟到，才认为负担过重
    this.slowRounds = late > 0.4 || beat > 40 * this.stride ? this.slowRounds + 1 : 0
    if (this.slowRounds < 3) return
    this.slowRounds = 0
    this.onSlow?.()
  }

  private createStars(tints: number[][]) {
    const { gl, count } = this
    const data = new Float32Array(count * 8)
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2
      const radius = 0.28 + Math.sqrt(Math.random()) * 10.5
      const tint = tints[Math.floor(Math.random() * tints.length)]
      data.set(
        [
          Math.cos(angle) * radius,
          Math.sin(angle) * radius,
          Math.random() * FAR,
          0.0026 + Math.random() ** 5 * 0.0105,
          ...tint,
          0.6 + Math.random() * 0.75
        ],
        i * 8
      )
    }
    const vao = gl.createVertexArray()!
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
    for (const i of [0, 1]) {
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16)
      gl.vertexAttribDivisor(i, 1)
    }
    gl.bindVertexArray(null)
    return vao
  }

  private createTexture(filter: number) {
    const { gl } = this
    const texture = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, texture)
    for (const name of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
      gl.texParameteri(gl.TEXTURE_2D, name, filter)
    for (const name of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, name, gl.CLAMP_TO_EDGE)
    return texture
  }

  /** 启用着色器程序，返回写入参数的函数；数值没变时不重复提交 */
  private use(name: ProgramName) {
    const { gl } = this
    const program = this.programs[name]
    gl.useProgram(program)
    let cache = this.uniforms.get(program)
    if (!cache) this.uniforms.set(program, (cache = new Map()))
    const entries = cache
    const entry = (key: string) => {
      let item = entries.get(key)
      if (!item)
        entries.set(key, (item = { location: gl.getUniformLocation(program, key), values: [] }))
      return item
    }
    const put = (key: string, ...values: number[]) => {
      const item = entry(key)
      if (item.values.length && values.every((v, i) => v === item.values[i])) return
      item.values = values
      const [x, y, z] = values
      if (values.length === 1) gl.uniform1f(item.location, x)
      else if (values.length === 2) gl.uniform2f(item.location, x, y)
      else gl.uniform3f(item.location, x, y, z)
    }
    return Object.assign(put, { at: (key: string) => entry(key).location })
  }

  private link(vertex: string, fragment: string) {
    const { gl } = this
    const program = gl.createProgram()!
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment]
    ] as const) {
      const shader = gl.createShader(type)!
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      gl.attachShader(program, shader)
      gl.deleteShader(shader)
    }
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
      throw new Error(gl.getProgramInfoLog(program) || '着色器链接失败')
    return program
  }
}

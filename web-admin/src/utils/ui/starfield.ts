/**
 * 星空穿梭引擎（原生 WebGL2，无第三方依赖）
 *
 * - 星体位置只在初始化时上传一次，逐帧仅更新 uniform，CPU 开销与星数无关
 * - 星云以 1/4 分辨率离屏渲染后放大，避免高分屏全屏噪声带来的 GPU 压力
 * - 速度带惯性：setSpeed 平滑加减速，jump 立即设定当前速度
 *
 * 文档站首页有一份副本 docs/.vitepress/theme/utils/starfield.ts，修改时一并同步
 *
 * @module utils/ui/starfield
 */

export interface StarfieldOptions {
  /** 星体数量 */
  count: number
  /** 巡航速度 */
  speed: number
  /** 星云强度 0-1 */
  nebula: number
  /** 消失点偏移（以画布高度为单位，中心为 0,0，向右向上为正） */
  origin: [number, number]
  /** 日间场景：浅色晨曦底，星体改用正常混合 */
  day?: boolean
}

const FAR = 12
const NEBULA_SCALE = 4
const MAX_DPR = 1.75

const QUAD_VS = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`

const NEBULA_FS = `#version 300 es
precision highp float;
uniform vec2 uRes,uC;uniform float uT,uAmt,uWarp,uDay;out vec4 o;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
void main(){
  vec2 p=(gl_FragCoord.xy-.5*uRes)/uRes.y,d=p-uC;
  float r=length(d);
  p-=d*uWarp*.35;
  vec2 q=vec2(fbm(p*1.5+uT*.022),fbm(p*1.5+vec2(5.2,1.3)-uT*.017));
  float f=fbm(p*1.7+q*1.9+vec2(uT*.012,0.));
  vec3 c=vec3(.012,.031,.036);
  c+=vec3(.02,.30,.27)*pow(smoothstep(.34,.86,f),1.5)*1.25*uAmt;
  c+=vec3(.03,.16,.34)*pow(smoothstep(.40,.86,q.x),1.4)*1.1*uAmt;
  c+=vec3(.16,.62,.54)*pow(smoothstep(.52,.90,f*.55+q.y*.55),3.)*.7*uAmt;
  c*=1.-.55*smoothstep(.35,1.25,r);
  c+=vec3(.10,.52,.47)*exp(-r*r*9.)*(.10*uAmt+uWarp*.55);
  if(uDay>.5){
    float up=gl_FragCoord.y/uRes.y;
    vec3 k=mix(vec3(.955,.985,.98),vec3(.86,.955,.965),up);
    k=mix(k,vec3(.36,.82,.74),pow(smoothstep(.36,.84,f),1.25)*.78*uAmt);
    k=mix(k,vec3(.44,.67,.98),pow(smoothstep(.40,.84,q.x),1.35)*.72*uAmt);
    k=mix(k,vec3(.70,.66,.99),pow(smoothstep(.50,.88,q.y),1.6)*.42*uAmt);
    k=mix(k,vec3(1.),exp(-r*r*7.)*(.55+uWarp*.4));
    c=k;
  }
  o=vec4(c,1);
}`

const BLIT_FS = `#version 300 es
precision highp float;
uniform sampler2D uTex;uniform vec2 uRes;out vec4 o;
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){o=vec4(texture(uTex,gl_FragCoord.xy/uRes).rgb+(h(gl_FragCoord.xy)-.5)/170.,1);}`

const STAR_VS = `#version 300 es
layout(location=0) in vec4 aS;layout(location=1) in vec4 aC;
uniform vec2 uRes,uC;uniform float uCam,uLen,uPx,uT,uCalm,uDay;
out vec2 vP;out float vL,vW,vA;out vec3 vC;
void main(){
  vec2 k=vec2(gl_VertexID&1,(gl_VertexID>>1)*2-1);
  float z=mod(aS.z-uCam,${FAR}.)+.12;
  vec2 hp=(aS.xy/z+uC)*uRes.y,tp=(aS.xy/(z+uLen)+uC)*uRes.y,d=hp-tp;
  float l=length(d);d=l>.01?d/l:vec2(1,0);
  float w=max(aS.w/z*uRes.y,uPx*.8),g=w*3.2;
  vec2 pos=mix(tp-d*g,hp+d*g,k.x)+vec2(-d.y,d.x)*k.y*g;
  vP=vec2(mix(-g,l+g,k.x),k.y*g);vL=l;vW=w;
  float a=smoothstep(0.,.3,1.-z/${FAR}.)*smoothstep(.12,.6,z)*aC.a;
  a*=mix(1.,.68+.32*sin(uT*(.8+aS.w*260.)+aS.z*40.),uCalm);
  vA=a;vC=aC.rgb*a;
  if(uDay>.5){
    // 平稳巡航时深色星体变淡变少，只留白色光点；加速时再显出流光
    float dark=1.-step(.99,aC.r);
    vA*=mix(1.,mix(1.15,.34*step(.45,fract(aS.z*7.3)),dark),uCalm);
    vC=aC.rgb;
  }
  gl_Position=vec4(pos/(uRes*.5),0,1);
}`

const STAR_FS = `#version 300 es
precision highp float;
in vec2 vP;in float vL,vW,vA;in vec3 vC;uniform float uDay;out vec4 o;
void main(){
  float x=clamp(vP.x,0.,vL),d=length(vec2(vP.x-x,vP.y));
  float i=smoothstep(vW,vW*.25,d)+exp(-d*d/(vW*vW*2.4))*.5;
  float t=vL>2.?pow(x/vL,1.5):1.;
  if(uDay>.5){float k=clamp(i*t*vA*.95,0.,1.);o=vec4(vC*k,k);}
  else o=vec4(vC*i*t,1);
}`

/** 星体色相：以冷白为主，点缀品牌青绿与冰蓝 */
const TINTS = [
  [0.93, 0.98, 1],
  [0.93, 0.98, 1],
  [0.8, 0.95, 1],
  [0.45, 0.95, 0.86],
  [0.5, 0.78, 1]
]

/** 日间星体色相：白色光点，点缀深青绿与天蓝 */
const DAY_TINTS = [
  [1, 1, 1],
  [1, 1, 1],
  [0.03, 0.58, 0.52],
  [0.06, 0.68, 0.6],
  [0.22, 0.5, 0.96]
]

export class Starfield {
  private gl: WebGL2RenderingContext
  private programs: Record<'nebula' | 'blit' | 'star', WebGLProgram>
  private uniforms = new Map<WebGLProgram, Map<string, WebGLUniformLocation | null>>()
  private vao: WebGLVertexArrayObject | null
  private buffer: WebGLBuffer | null
  private texture: WebGLTexture | null
  private framebuffer: WebGLFramebuffer | null
  private raf = 0
  private last = 0
  private time = Math.random() * 60
  private camera = 0
  private current: number
  private target: number
  private pointer = [0, 0]
  private drift = [0, 0]
  private dpr = 1

  constructor(
    private canvas: HTMLCanvasElement,
    private options: StarfieldOptions
  ) {
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      powerPreference: 'low-power'
    })
    if (!gl) throw new Error('WebGL2 is not available')
    this.gl = gl
    this.current = this.target = options.speed
    this.programs = {
      nebula: this.link(QUAD_VS, NEBULA_FS),
      blit: this.link(QUAD_VS, BLIT_FS),
      star: this.link(STAR_VS, STAR_FS)
    }

    const data = new Float32Array(options.count * 8)
    for (let i = 0; i < options.count; i++) {
      const angle = Math.random() * Math.PI * 2
      const radius = 0.28 + Math.sqrt(Math.random()) * 10.5
      const tints = options.day ? DAY_TINTS : TINTS
      const tint = tints[(Math.random() * tints.length) | 0]
      const big = Math.random() ** 5
      data.set(
        [
          Math.cos(angle) * radius,
          Math.sin(angle) * radius,
          Math.random() * FAR,
          0.0026 + big * 0.0105,
          tint[0],
          tint[1],
          tint[2],
          0.6 + Math.random() * 0.75
        ],
        i * 8
      )
    }
    this.vao = gl.createVertexArray()
    this.buffer = gl.createBuffer()
    gl.bindVertexArray(this.vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer)
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
    for (const i of [0, 1]) {
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16)
      gl.vertexAttribDivisor(i, 1)
    }
    gl.bindVertexArray(null)

    this.texture = gl.createTexture()
    this.framebuffer = gl.createFramebuffer()
    gl.bindTexture(gl.TEXTURE_2D, this.texture)
    for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
      gl.texParameteri(gl.TEXTURE_2D, p, gl.LINEAR)
    for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE)
    this.resize()
  }

  /** 平滑过渡到目标速度 */
  setSpeed(speed: number) {
    this.target = speed
  }

  /** 立即设定当前速度，随后按惯性回到目标速度 */
  jump(speed: number) {
    this.current = speed
  }

  /** 指针位置（-1 ~ 1），用于消失点视差 */
  setPointer(x: number, y: number) {
    this.pointer = [x, y]
  }

  resize() {
    const { gl, canvas } = this
    if (!canvas.clientWidth || !canvas.clientHeight) return
    this.dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR)
    const w = Math.max(1, Math.round(canvas.clientWidth * this.dpr))
    const h = Math.max(1, Math.round(canvas.clientHeight * this.dpr))
    if (canvas.width === w && canvas.height === h) return
    canvas.width = w
    canvas.height = h
    gl.bindTexture(gl.TEXTURE_2D, this.texture)
    // 10bit 通道，避免深色渐变放大后出现色带
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGB10_A2,
      ...this.nebulaSize(),
      0,
      gl.RGBA,
      gl.UNSIGNED_INT_2_10_10_10_REV,
      null
    )
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.framebuffer)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.texture, 0)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    if (!this.raf) this.render(0)
  }

  start() {
    if (this.raf) return
    this.last = performance.now()
    const tick = (now: number) => {
      this.raf = requestAnimationFrame(tick)
      this.render(Math.min(0.05, (now - this.last) / 1000))
      this.last = now
    }
    this.raf = requestAnimationFrame(tick)
  }

  stop() {
    cancelAnimationFrame(this.raf)
    this.raf = 0
  }

  destroy() {
    this.stop()
    const { gl } = this
    Object.values(this.programs).forEach((p) => gl.deleteProgram(p))
    gl.deleteBuffer(this.buffer)
    gl.deleteVertexArray(this.vao)
    gl.deleteTexture(this.texture)
    gl.deleteFramebuffer(this.framebuffer)
    gl.getExtension('WEBGL_lose_context')?.loseContext()
  }

  /** 渲染一帧；dt 为 0 时输出静态画面（减弱动态效果时使用） */
  render(dt: number) {
    const { gl, canvas, options, programs } = this
    this.time += dt
    // 加速干脆、减速绵长
    this.current +=
      (this.target - this.current) * (1 - Math.exp(-dt * (this.target > this.current ? 3.4 : 1.7)))
    this.camera = (this.camera + this.current * dt) % FAR
    for (const i of [0, 1])
      this.drift[i] += (this.pointer[i] * 0.045 - this.drift[i]) * (1 - Math.exp(-dt * 2.2))
    const cx = options.origin[0] + this.drift[0]
    const cy = options.origin[1] + this.drift[1]
    const warp = Math.min(1, Math.max(0, (this.current - 2) / 11))
    const [nw, nh] = this.nebulaSize()

    gl.disable(gl.BLEND)
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.framebuffer)
    gl.viewport(0, 0, nw, nh)
    gl.useProgram(programs.nebula)
    gl.uniform2f(this.loc(programs.nebula, 'uRes'), nw, nh)
    gl.uniform2f(this.loc(programs.nebula, 'uC'), cx, cy)
    gl.uniform1f(this.loc(programs.nebula, 'uT'), this.time)
    gl.uniform1f(this.loc(programs.nebula, 'uAmt'), options.nebula)
    gl.uniform1f(this.loc(programs.nebula, 'uWarp'), warp)
    gl.uniform1f(this.loc(programs.nebula, 'uDay'), options.day ? 1 : 0)
    gl.drawArrays(gl.TRIANGLES, 0, 3)

    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.useProgram(programs.blit)
    gl.bindTexture(gl.TEXTURE_2D, this.texture)
    gl.uniform2f(this.loc(programs.blit, 'uRes'), canvas.width, canvas.height)
    gl.drawArrays(gl.TRIANGLES, 0, 3)

    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, options.day ? gl.ONE_MINUS_SRC_ALPHA : gl.ONE)
    gl.useProgram(programs.star)
    gl.uniform1f(this.loc(programs.star, 'uDay'), options.day ? 1 : 0)
    gl.uniform2f(this.loc(programs.star, 'uRes'), canvas.width, canvas.height)
    gl.uniform2f(this.loc(programs.star, 'uC'), cx, cy)
    gl.uniform1f(this.loc(programs.star, 'uCam'), this.camera)
    gl.uniform1f(this.loc(programs.star, 'uLen'), this.current * 0.11 + warp * warp * 1.6)
    gl.uniform1f(this.loc(programs.star, 'uPx'), this.dpr)
    gl.uniform1f(this.loc(programs.star, 'uT'), this.time)
    gl.uniform1f(this.loc(programs.star, 'uCalm'), 1 - warp)
    gl.bindVertexArray(this.vao)
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, options.count)
    gl.bindVertexArray(null)
  }

  private nebulaSize(): [number, number] {
    return [
      Math.max(1, Math.ceil(this.canvas.width / NEBULA_SCALE)),
      Math.max(1, Math.ceil(this.canvas.height / NEBULA_SCALE))
    ]
  }

  private loc(program: WebGLProgram, name: string) {
    let map = this.uniforms.get(program)
    if (!map) this.uniforms.set(program, (map = new Map()))
    if (!map.has(name)) map.set(name, this.gl.getUniformLocation(program, name))
    return map.get(name)!
  }

  private link(vs: string, fs: string) {
    const { gl } = this
    const program = gl.createProgram()!
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vs],
      [gl.FRAGMENT_SHADER, fs]
    ] as const) {
      const shader = gl.createShader(type)!
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      gl.attachShader(program, shader)
      gl.deleteShader(shader)
    }
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(program) || 'Starfield shader failed to link')
    }
    return program
  }
}

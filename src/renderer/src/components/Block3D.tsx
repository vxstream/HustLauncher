import { useEffect, useState } from 'react'
import grassTop from '../assets/block-textures/grass_top_tinted.png'
import grassSide from '../assets/block-textures/grass_side_tinted.png'
import dirt from '../assets/block-textures/dirt.png'
import stone from '../assets/block-textures/stone.png'
import diamondOre from '../assets/block-textures/diamond_ore.png'
import planks from '../assets/block-textures/oak_planks.png'
import craftTop from '../assets/block-textures/crafting_table_top.png'
import craftFront from '../assets/block-textures/crafting_table_front.png'
import craftSide from '../assets/block-textures/crafting_table_side.png'
import furnaceTop from '../assets/block-textures/furnace_top.png'
import furnaceFront from '../assets/block-textures/furnace_front.png'
import furnaceSide from '../assets/block-textures/furnace_side.png'
import diamondBlock from '../assets/block-textures/diamond_block.png'
import emeraldBlock from '../assets/block-textures/emerald_block.png'
import goldBlock from '../assets/block-textures/gold_block.png'
import ironBlock from '../assets/block-textures/iron_block.png'

interface Faces { top: string; left: string; right: string }

const all = (u: string): Faces => ({ top: u, left: u, right: u })

export const BLOCKS: Record<string, Faces> = {
  grass_block: { top: grassTop, left: grassSide, right: grassSide },
  diamond_ore: all(diamondOre),
  stone: all(stone),
  dirt: all(dirt),
  planks_oak: all(planks),
  crafting_table: { top: craftTop, left: craftFront, right: craftSide },
  furnace: { top: furnaceTop, left: furnaceFront, right: furnaceSide },
  diamond_block: all(diamondBlock),
  emerald_block: all(emeraldBlock),
  gold_block: all(goldBlock),
  iron_block: all(ironBlock)
}

const imgCache = new Map<string, Promise<HTMLImageElement>>()
const loadImg = (src: string): Promise<HTMLImageElement> => {
  let p = imgCache.get(src)
  if (!p) {
    p = new Promise((res, rej) => {
      const i = new Image()
      i.onload = () => res(i)
      i.onerror = rej
      i.src = src
    })
    imgCache.set(src, p)
  }
  return p
}

const SIZE = 256
const urlCache = new Map<string, Promise<string>>()

/** Renders an isometric cube from the three visible textures with nearest-neighbour sampling. */
function render(name: string): Promise<string> {
  let p = urlCache.get(name)
  if (p) return p
  const f = BLOCKS[name] || BLOCKS.grass_block
  p = Promise.all([loadImg(f.top), loadImg(f.left), loadImg(f.right)]).then(([top, left, right]) => {
    const c = document.createElement('canvas')
    c.width = SIZE
    c.height = SIZE
    const g = c.getContext('2d')!
    g.imageSmoothingEnabled = false
    const e = SIZE / 2
    const dx = (e * Math.sqrt(3)) / 2
    const dy = e / 2
    const cx = SIZE / 2

    const face = (img: HTMLImageElement, ox: number, oy: number, ux: number, uy: number, vx: number, vy: number, shade: number): void => {
      g.save()
      g.beginPath()
      g.moveTo(ox, oy)
      g.lineTo(ox + ux, oy + uy)
      g.lineTo(ox + ux + vx, oy + uy + vy)
      g.lineTo(ox + vx, oy + vy)
      g.closePath()
      g.clip()
      const n = img.width
      g.setTransform(ux / n, uy / n, vx / n, vy / n, ox, oy)
      g.drawImage(img, 0, 0)
      g.restore()
      if (shade > 0) {
        g.save()
        g.fillStyle = `rgba(0,0,0,${shade})`
        g.beginPath()
        g.moveTo(ox, oy)
        g.lineTo(ox + ux, oy + uy)
        g.lineTo(ox + ux + vx, oy + uy + vy)
        g.lineTo(ox + vx, oy + vy)
        g.closePath()
        g.fill()
        g.restore()
      }
    }

    // top: T -> R (u), T -> L (v)
    face(top, cx, 0, dx, dy, -dx, dy, 0)
    // left side: L -> C (u), down (v)
    face(left, cx - dx, dy, dx, dy, 0, e, 0.22)
    // right side: C -> R (u), down (v)
    face(right, cx, e, dx, -dy, 0, e, 0.42)
    return c.toDataURL('image/png')
  })
  urlCache.set(name, p)
  return p
}

export function Block3D({ type, size = 40 }: { type?: string; size?: number }): React.JSX.Element {
  const name = type && BLOCKS[type] ? type : 'grass_block'
  const [url, setUrl] = useState('')
  useEffect(() => {
    let dead = false
    void render(name).then((u) => !dead && setUrl(u))
    return () => { dead = true }
  }, [name])
  return (
    <img
      src={url || undefined}
      width={size}
      height={size}
      draggable={false}
      style={{ display: 'block', flex: 'none', filter: 'drop-shadow(0 4px 6px rgba(0,0,0,.45))', visibility: url ? 'visible' : 'hidden' }}
    />
  )
}

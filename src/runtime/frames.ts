/** Waits for painted frames. A hidden document paints none, so it does not wait there. */
export async function waitForAnimationFrames(count: number): Promise<void> {
  for (let index = 0; index < count; index += 1) {
    if (document.hidden) return
    await new Promise<void>((resolve) => {
      const finish = () => {
        cancelAnimationFrame(frame)
        document.removeEventListener('visibilitychange', onVisibility)
        resolve()
      }
      const onVisibility = () => {
        if (document.hidden) finish()
      }
      const frame = requestAnimationFrame(finish)
      document.addEventListener('visibilitychange', onVisibility)
    })
  }
}

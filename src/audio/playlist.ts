export interface Track {
  readonly title: string
  readonly src: string
}

export const playlist: readonly Track[] = [
  { title: "What's Up Danger", src: './songs/whats-up-danger.mp3' },
  { title: 'Elevate', src: './songs/elevate.mp3' },
  { title: 'Start a Riot', src: './songs/start-a-riot.mp3' },
  { title: 'Home', src: './songs/home.mp3' },
  { title: 'Hide', src: './songs/hide.mp3' },
  { title: 'Save The Day', src: './songs/save-the-day.mp3' },
  { title: 'Scared of the Dark', src: './songs/scared-of-the-dark.mp3' },
  { title: 'Memories', src: './songs/memories.mp3' },
  { title: 'Invincible', src: './songs/invincible.mp3' },
  { title: 'Familia', src: './songs/familia.mp3' },
  { title: 'Way Up', src: './songs/way-up.mp3' },
]

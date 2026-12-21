export type StoryLanguage = 'English' | 'Bangla';

export type StoryGenre =
  | 'Life drama'
  | 'Kindness & karma'
  | 'Animal fables'
  | 'Horror & ghosts'
  | 'Comedy skit'
  | 'Fairy tales'
  | 'Tech comedy';

export type StoryFormat = 'Shorts' | 'Wide';

export type BackgroundId =
  | 'riverbank'
  | 'classroom'
  | 'city'
  | 'living-room'
  | 'train-station'
  | 'mela';

export type CharacterPresetId =
  | 'boy'
  | 'girl'
  | 'elder'
  | 'monkey'
  | 'crocodile'
  | 'ghost';

export type CharacterExpression =
  | 'neutral'
  | 'happy'
  | 'sad'
  | 'surprised'
  | 'angry';

export type CharacterAction = 'idle' | 'talk' | 'wave' | 'walk';

export type SubtitleStyle = 'bubble' | 'caption';

export interface SceneCharacter {
  id: string;
  name: string;
  presetId: CharacterPresetId;
  x: number; // 0..1
  y: number; // 0..1
  scale: number; // 0.5..2.0
  flipX: boolean;
  expression: CharacterExpression;
  action: CharacterAction;
}

export interface SceneDialogue {
  speakerId: string;
  text: string;
  startTime: number; // seconds within scene
  duration: number; // seconds
}

export interface CartoonScene {
  id: string;
  title: string;
  duration: number; // 2..15 seconds
  backgroundId: BackgroundId;
  cameraZoom: number; // 1.0..1.3
  characters: SceneCharacter[];
  dialogue: SceneDialogue;
  transition: 'cut' | 'fade';
  audioUrl?: string;
  audioName?: string;
}

export interface StoryTemplate {
  id: string;
  title: string;
  language: StoryLanguage;
  genre: StoryGenre;
  format: StoryFormat;
  description: string;
  thumbnailBg: string;
  subtitleStyle?: SubtitleStyle;
  scenes: CartoonScene[];
}

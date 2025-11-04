
export type Emotion = 'vui' | 'buồn' | 'ngạc nhiên' | 'yêu' | 'trung lập' | 'tức' | 'default';

export interface ChatMessage {
    id: string;
    role: 'user' | 'model';
    text: string;
    emotion?: Emotion;
    groundingChunks?: GroundingChunk[];
}

export interface GroundingChunk {
    maps?: {
      uri: string;
      title: string;
    };
    web?: {
      uri: string;
      title: string;
    };
}

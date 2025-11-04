
import React, { useState, useRef, useCallback } from 'react';
import { GoogleGenAI, LiveSession, LiveServerMessage, Modality } from '@google/genai';
import { createBlob, decode, decodeAudioData } from '../utils/audioUtils';
import { Mic, MicOff, Loader, ServerCrash } from 'lucide-react';
import { SYSTEM_PROMPT } from '../services/geminiService';

enum ConnectionState {
    IDLE,
    CONNECTING,
    CONNECTED,
    ERROR,
    CLOSING,
}

const VoiceChat: React.FC = () => {
    const [connectionState, setConnectionState] = useState<ConnectionState>(ConnectionState.IDLE);
    const sessionPromiseRef = useRef<Promise<LiveSession> | null>(null);
    const audioContextRef = useRef<AudioContext | null>(null);
    const outputAudioContextRef = useRef<AudioContext | null>(null);
    const mediaStreamRef = useRef<MediaStream | null>(null);
    const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);

    const cleanup = useCallback(() => {
        if (mediaStreamRef.current) {
            mediaStreamRef.current.getTracks().forEach(track => track.stop());
            mediaStreamRef.current = null;
        }
        if (scriptProcessorRef.current) {
            scriptProcessorRef.current.disconnect();
            scriptProcessorRef.current = null;
        }
        if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
            audioContextRef.current.close();
        }
        if (outputAudioContextRef.current && outputAudioContextRef.current.state !== 'closed') {
            outputAudioContextRef.current.close();
        }
    }, []);

    const stopConversation = useCallback(async () => {
        setConnectionState(ConnectionState.CLOSING);
        if (sessionPromiseRef.current) {
            try {
                const session = await sessionPromiseRef.current;
                session.close();
            } catch (e) {
                console.error("Error closing session:", e);
            }
        }
        cleanup();
        sessionPromiseRef.current = null;
        setConnectionState(ConnectionState.IDLE);
    }, [cleanup]);
    
    const startConversation = useCallback(async () => {
        setConnectionState(ConnectionState.CONNECTING);
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            mediaStreamRef.current = stream;

            const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });

            let nextStartTime = 0;
            const sources = new Set<AudioBufferSourceNode>();

            sessionPromiseRef.current = ai.live.connect({
                model: 'gemini-2.5-flash-native-audio-preview-09-2025',
                config: {
                    responseModalities: [Modality.AUDIO],
                    speechConfig: {
                        voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } },
                    },
                    systemInstruction: SYSTEM_PROMPT,
                },
                callbacks: {
                    onopen: () => {
                        setConnectionState(ConnectionState.CONNECTED);
                        // FIX: Cast window to any to access webkitAudioContext for broader browser support.
                        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
                        // FIX: Cast window to any to access webkitAudioContext for broader browser support.
                        outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
                        
                        const source = audioContextRef.current.createMediaStreamSource(stream);
                        scriptProcessorRef.current = audioContextRef.current.createScriptProcessor(4096, 1, 1);
                        
                        scriptProcessorRef.current.onaudioprocess = (audioProcessingEvent) => {
                            const inputData = audioProcessingEvent.inputBuffer.getChannelData(0);
                            const pcmBlob = createBlob(inputData);
                            sessionPromiseRef.current?.then((session) => {
                                session.sendRealtimeInput({ media: pcmBlob });
                            });
                        };
                        
                        source.connect(scriptProcessorRef.current);
                        scriptProcessorRef.current.connect(audioContextRef.current.destination);
                    },
                    onmessage: async (message: LiveServerMessage) => {
                        const base64EncodedAudioString = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
                        if (base64EncodedAudioString && outputAudioContextRef.current) {
                            nextStartTime = Math.max(nextStartTime, outputAudioContextRef.current.currentTime);
                            const audioBuffer = await decodeAudioData(
                                decode(base64EncodedAudioString),
                                outputAudioContextRef.current,
                                24000,
                                1,
                            );
                            const source = outputAudioContextRef.current.createBufferSource();
                            source.buffer = audioBuffer;
                            source.connect(outputAudioContextRef.current.destination);
                            source.addEventListener('ended', () => sources.delete(source));
                            source.start(nextStartTime);
                            nextStartTime += audioBuffer.duration;
                            sources.add(source);
                        }
                    },
                    onerror: (e: ErrorEvent) => {
                        console.error("Session error:", e);
                        setConnectionState(ConnectionState.ERROR);
                        cleanup();
                    },
                    onclose: () => {
                        // This might be called when stopConversation is initiated, so we check the state.
                        if (connectionState !== ConnectionState.CLOSING) {
                           setConnectionState(ConnectionState.IDLE);
                           cleanup();
                        }
                    },
                },
            });
        } catch (error) {
            console.error("Failed to start conversation:", error);
            setConnectionState(ConnectionState.ERROR);
            cleanup();
        }
    }, [cleanup, connectionState]);

    const renderContent = () => {
        switch (connectionState) {
            case ConnectionState.IDLE:
                return (
                    <button onClick={startConversation} className="bg-blue-600 hover:bg-blue-700 transition-all duration-300 text-white rounded-full p-8 flex flex-col items-center justify-center space-y-2 shadow-lg hover:shadow-2xl">
                        <Mic size={48} />
                        <span className="text-lg font-semibold">Bắt đầu trò chuyện</span>
                    </button>
                );
            case ConnectionState.CONNECTING:
                return (
                    <div className="text-center space-y-4">
                        <Loader size={64} className="animate-spin text-blue-400 mx-auto" />
                        <p className="text-lg">Đang kết nối...</p>
                    </div>
                );
            case ConnectionState.CONNECTED:
                return (
                    <button onClick={stopConversation} className="bg-red-600 hover:bg-red-700 transition-all duration-300 text-white rounded-full p-8 flex flex-col items-center justify-center space-y-2 shadow-lg hover:shadow-2xl animate-pulse">
                        <MicOff size={48} />
                        <span className="text-lg font-semibold">Kết thúc</span>
                    </button>
                );
            case ConnectionState.CLOSING:
                 return (
                    <div className="text-center space-y-4">
                        <Loader size={64} className="animate-spin text-gray-400 mx-auto" />
                        <p className="text-lg">Đang kết thúc...</p>
                    </div>
                );
            case ConnectionState.ERROR:
                return (
                     <div className="text-center space-y-4 text-red-400">
                        <ServerCrash size={64} className="mx-auto" />
                        <p className="text-lg">Đã xảy ra lỗi</p>
                        <button onClick={startConversation} className="bg-gray-600 hover:bg-gray-700 text-white font-bold py-2 px-4 rounded">
                            Thử lại
                        </button>
                    </div>
                );
        }
    };

    return (
        <div className="flex flex-col h-full items-center justify-center bg-gray-800/50 p-4">
            {renderContent()}
        </div>
    );
};

export default VoiceChat;

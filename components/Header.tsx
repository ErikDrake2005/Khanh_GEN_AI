
import React from 'react';
import { MessageSquare, Mic } from 'lucide-react';

interface HeaderProps {
    activeTab: 'chat' | 'voice';
    setActiveTab: (tab: 'chat' | 'voice') => void;
}

const Header: React.FC<HeaderProps> = ({ activeTab, setActiveTab }) => {
    const inactiveTabClasses = "flex items-center gap-2 px-4 py-3 text-gray-400 hover:text-white hover:bg-gray-700 transition-colors duration-200 rounded-lg";
    const activeTabClasses = "flex items-center gap-2 px-4 py-3 text-white bg-blue-600 rounded-lg shadow-md";

    return (
        <header className="bg-gray-800 p-4 shadow-lg flex justify-center items-center">
            <div className="flex space-x-2 bg-gray-900 p-1 rounded-xl">
                <button
                    onClick={() => setActiveTab('chat')}
                    className={activeTab === 'chat' ? activeTabClasses : inactiveTabClasses}
                >
                    <MessageSquare size={20} />
                    <span>Trò chuyện (Chữ)</span>
                </button>
                <button
                    onClick={() => setActiveTab('voice')}
                    className={activeTab === 'voice' ? activeTabClasses : inactiveTabClasses}
                >
                    <Mic size={20} />
                    <span>Trò chuyện (Giọng nói)</span>
                </button>
            </div>
        </header>
    );
};

export default Header;

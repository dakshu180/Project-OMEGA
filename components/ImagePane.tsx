import React from 'react';
import { motion } from 'framer-motion';
import { X, Download, Image as ImageIcon } from 'lucide-react';

interface ImagePaneProps {
    image: string;
    onClose: () => void;
}

const ImagePane: React.FC<ImagePaneProps> = ({ image, onClose }) => {
    const handleDownload = () => {
        const link = document.createElement('a');
        link.href = image;
        link.download = `kreo-generated-${Date.now()}.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    return (
        <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="absolute inset-0 z-40 bg-slate-900/90 backdrop-blur-xl flex flex-col"
        >
            {/* Header */}
            <div className="p-4 border-b border-white/10 flex justify-between items-center bg-black/20">
                <div className="flex items-center gap-2 text-cyan-400">
                    <ImageIcon size={18} />
                    <span className="text-xs font-bold tracking-wider">GENERATED OUTPUT</span>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        onClick={handleDownload}
                        className="p-2 hover:bg-white/10 rounded-lg text-cyan-400 transition-colors"
                        title="Download Image"
                    >
                        <Download size={18} />
                    </button>
                    <button
                        onClick={onClose}
                        className="p-2 hover:bg-white/10 rounded-lg text-slate-400 hover:text-white transition-colors"
                        title="Close"
                    >
                        <X size={18} />
                    </button>
                </div>
            </div>

            {/* Image Container */}
            <div className="flex-1 p-4 flex items-center justify-center overflow-hidden">
                <img
                    src={image}
                    alt="Generated Content"
                    className="max-w-full max-h-full object-contain rounded-lg shadow-2xl border border-white/10"
                />
            </div>
        </motion.div>
    );
};

export default ImagePane;

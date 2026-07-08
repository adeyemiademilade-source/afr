import React from 'react';

export default function Modal({ isOpen, onClose, children }) {
  if (!isOpen) return null;

  return (
    <div className="fixed top-0 left-0 right-0 bottom-0 bg-black/20 flex justify-center z-50" onClick={onClose}>
    
      <div className="bg-white p-1 sm:p-6 rounded-lg w-['90%'] max-h-['100vh']  max-w-full relative"  onClick={(e) => e.stopPropagation()} >
        <button 
          onClick={onClose}
          className="absolute top-3 right-3 text-red-500 hover:text-red-700 cursor-pointer focus:outline-none" >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
        {children}
      </div>
    </div>
  );
}

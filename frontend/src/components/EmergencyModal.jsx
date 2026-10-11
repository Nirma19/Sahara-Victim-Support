import React, { createContext, useContext, useState, useEffect } from 'react';
import { PhoneCall, Copy, Check, X, ShieldAlert, PhoneForwarded } from 'lucide-react';

export const isMobileDevice = () => {
  if (typeof navigator === 'undefined') return false;
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
};

export const HELPLINES = [
  {
    number: '112',
    label: 'Emergency',
    color: '#f43f5e',
    textColor: '#f43f5e'
  },
  {
    number: '181',
    label: "Women's Helpline",
    color: '#818cf8',
    textColor: '#818cf8'
  },
  {
    number: '14490',
    label: "Women's Helpline",
    color: '#818cf8',
    textColor: '#818cf8'
  },
  {
    number: '1930',
    label: 'Cyber Fraud',
    color: '#fbbf24',
    textColor: '#fbbf24'
  }
];

const EmergencyModalContext = createContext({
  isOpen: false,
  selectedNumber: '112',
  openEmergencyModal: () => {},
  closeEmergencyModal: () => {},
  setSelectedNumber: () => {}
});

export function useEmergencyModal() {
  return useContext(EmergencyModalContext);
}

export function EmergencyModalProvider({ children }) {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedNumber, setSelectedNumber] = useState('112');

  const openEmergencyModal = (number = '112') => {
    setSelectedNumber(number);
    setIsOpen(true);
  };

  const closeEmergencyModal = () => {
    setIsOpen(false);
  };

  return (
    <EmergencyModalContext.Provider
      value={{
        isOpen,
        selectedNumber,
        openEmergencyModal,
        closeEmergencyModal,
        setSelectedNumber
      }}
    >
      {children}
      {isOpen && (
        <EmergencyModal
          selectedNumber={selectedNumber}
          onSelectNumber={setSelectedNumber}
          onClose={closeEmergencyModal}
        />
      )}
    </EmergencyModalContext.Provider>
  );
}

export default function EmergencyModal({ selectedNumber, onSelectNumber, onClose }) {
  const [copiedNumber, setCopiedNumber] = useState(null);

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const handleCopy = (number, e) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(number);
    } else {
      const el = document.createElement('textarea');
      el.value = number;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
    }
    setCopiedNumber(number);
    setTimeout(() => {
      setCopiedNumber(null);
    }, 2000);
  };

  const activeHelpline =
    HELPLINES.find((h) => h.number === selectedNumber) || HELPLINES[0];

  return (
    <div
      className="emergency-modal-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="emergency-modal-title"
    >
      <div
        className="emergency-modal-card"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="emergency-modal-header">
          <div className="emergency-modal-title-wrap">
            <ShieldAlert size={20} color="#f43f5e" />
            <h2 id="emergency-modal-title" className="emergency-modal-title">
              Emergency Helpline
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="emergency-modal-close-btn"
            aria-label="Close dialog"
          >
            <X size={18} />
          </button>
        </div>

        {/* Featured Large Number Box */}
        <div className="emergency-modal-featured-box">
          <span
            className="emergency-modal-featured-label"
            style={{ color: activeHelpline.textColor }}
          >
            {activeHelpline.label}
          </span>

          <div
            className="emergency-modal-large-number"
            style={{ color: activeHelpline.textColor }}
          >
            {activeHelpline.number}
          </div>

          <p className="emergency-modal-instruction">
            Dial this number from your phone.
          </p>

          <button
            type="button"
            onClick={(e) => handleCopy(activeHelpline.number, e)}
            className={`emergency-modal-copy-btn ${
              copiedNumber === activeHelpline.number ? 'copied' : ''
            }`}
          >
            {copiedNumber === activeHelpline.number ? (
              <>
                <Check size={16} /> Copied!
              </>
            ) : (
              <>
                <Copy size={16} /> Copy number
              </>
            )}
          </button>
        </div>

        {/* Ordered Helplines List (112 first, then 181, 14490, 1930) */}
        <div className="emergency-modal-list-section">
          <div className="emergency-modal-list-heading">
            All Emergency Helplines
          </div>
          <div className="emergency-modal-list">
            {HELPLINES.map((item) => {
              const isSelected = item.number === activeHelpline.number;
              const isCopied = copiedNumber === item.number;
              return (
                <div
                  key={item.number}
                  className={`emergency-modal-list-item ${
                    isSelected ? 'active' : ''
                  }`}
                  onClick={() => onSelectNumber && onSelectNumber(item.number)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      onSelectNumber && onSelectNumber(item.number);
                    }
                  }}
                >
                  <div className="emergency-modal-item-left">
                    <span
                      className="emergency-modal-item-num"
                      style={{ color: item.textColor }}
                    >
                      {item.number}
                    </span>
                    <span className="emergency-modal-item-label">
                      {item.label}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => handleCopy(item.number, e)}
                    className={`emergency-modal-item-copy-btn ${
                      isCopied ? 'copied' : ''
                    }`}
                    title={`Copy ${item.number}`}
                  >
                    {isCopied ? (
                      <>
                        <Check size={13} /> Copied
                      </>
                    ) : (
                      <>
                        <Copy size={13} /> Copy number
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Safety Call-History Tip */}
        <p className="emergency-modal-history-tip">
          Calls appear in your phone's call history. If someone else checks your
          phone, you may want to delete the entry afterwards.
        </p>

        {/* Footer Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="btn-secondary emergency-modal-footer-btn"
        >
          Close Window
        </button>
      </div>
    </div>
  );
}

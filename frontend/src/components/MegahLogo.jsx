import React from 'react';

export default function MegahLogo({ compact = false }) {
  return (
    <div className="megah-logo">
      <img src="/images/megah-mark.svg" width="46" height="41" alt={compact ? 'PT Megah Abadi' : ''} />
      {!compact && (
        <div>
          <strong>PT Megah Abadi</strong>
          <span>Integrated ERP</span>
        </div>
      )}
    </div>
  );
}

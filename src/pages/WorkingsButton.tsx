import React, { useState } from 'react';
import type { Inputs } from '../engine.ts';
import type { Result } from '../utils/pageFigures.ts';
import { downloadWorkings } from '../utils/workings.ts';

// Downloads the spreadsheet that shows how patients, nurses and doctors are counted
export const WorkingsButton: React.FC<{ inputs: Inputs; scenario: Result; name: string }> = ({ inputs, scenario, name }) => {
  const [says, setSays] = useState('');
  const download = async () => {
    setSays('');
    try { await downloadWorkings(inputs, scenario, name); } catch { setSays('The spreadsheet could not be made. Please try again.'); }
  };
  return (
    <div className="wk">
      <button type="button" className="btn" onClick={download}>Download the calculations</button>
      {says && <p role="status" className="says">{says}</p>}
    </div>
  );
};

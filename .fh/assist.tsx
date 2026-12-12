import React from 'react';
import { createRoot } from 'react-dom/client';
import { Assistant } from '../src/Assistant';
import { SAMPLE, compute } from '../src/boq';

const params = new URLSearchParams(location.search);
const theme = params.get('theme') || '';
if (theme) document.documentElement.setAttribute('data-boq-theme', theme);
const premium = params.get('premium') !== '0';
const filmUsed = Number(params.get('film') || 0);
const usage = filmUsed ? { ask: 0, cmd: 0, radar: 0, report: 0, ready: 0, film: filmUsed } : null;
const schedule = compute(SAMPLE);
createRoot(document.getElementById('root') as HTMLElement).render(
    <div style={{ padding: 0, fontFamily: 'system-ui', direction: 'rtl' }}>
        <Assistant project={SAMPLE} schedule={schedule} name="مشروع تجريبي" onApply={() => {}} premium={premium} authReady={true} signedIn={true} onSignIn={() => {}} usage={usage as never} usageError={false} usageErrorCode="" onRetryUsage={() => {}} onConsume={() => {}} />
    </div>,
);

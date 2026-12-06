// The 27.1 interface preview. The built-in window loads this file when the preview is downloaded and switched on, and calls start().
import { mount } from 'svelte';
import '../app.css';
import '../motion.css';
import '../themes.css';
import './preview.css';
import PreviewApp from './PreviewApp.svelte';
import { installPointerFx } from './pointerfx.js';

export function start(target) {
  document.documentElement.dataset.ui = '27.1';
  installPointerFx();
  return mount(PreviewApp, { target });
}

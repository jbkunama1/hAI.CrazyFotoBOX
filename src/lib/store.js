/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import 'immer'
import { create } from 'zustand'
import { immer } from 'zustand/middleware/immer'
import { createSelectorFunctions } from 'auto-zustand-selectors-hook'
import modes from './modes'
import { getSavedTheme } from './themes'

const initialMode = modes.renaissance ? 'renaissance' : Object.keys(modes)[0]

export default createSelectorFunctions(
  create(
    immer(() => ({
      didInit: false,
      photos: [],
      activeMode: initialMode,
      activePreFilter: 'none',
      theme: getSavedTheme(),
      gifInProgress: false,
      gifUrl: null,
      isPreviewingGif: false,
      customPrompt: '',
      inputDelay: 333,
      outputDelay: 833,
      toast: null,
    }))
  )
)

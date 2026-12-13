import { Samples } from './samples'

const bank = new Samples().table
self.postMessage(bank, { transfer: Array.from(bank.values(), (channel) => channel.buffer) })

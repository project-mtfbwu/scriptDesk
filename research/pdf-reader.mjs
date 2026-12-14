import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {openPage} from './reader.mjs'
export function readDocument(url,signal){
 return openPage(url,signal,data=>execFileSync('/usr/bin/swift',[fileURLToPath(new URL('pdf-text.swift',import.meta.url))],
 {input:data,encoding:'utf8',timeout:15000,maxBuffer:2000000,stdio:['pipe','pipe','pipe']}))
}

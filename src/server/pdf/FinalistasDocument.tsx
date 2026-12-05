import React from 'react';
import { Document, Page, StyleSheet, Text, View } from '@react-pdf/renderer';
// Registra as fontes Barlow usadas aqui.
import './SumulaDocument';

const INK = '#111111';
const MUTED = '#555555';
const LINE = '#9a9a9a';
const ZEBRA = '#f3f3f3';

const s = StyleSheet.create({
  page: { paddingTop: 26, paddingBottom: 54, paddingHorizontal: 28, fontFamily: 'Barlow', fontSize: 9.5, color: INK },
  header: { flexDirection: 'row', justifyContent: 'space-between', borderBottomWidth: 1.2, borderColor: INK, paddingBottom: 6, marginBottom: 6 },
  label: { fontFamily: 'Barlow Condensed', fontWeight: 600, fontSize: 9, letterSpacing: 1.2, textTransform: 'uppercase', color: MUTED },
  title: { fontFamily: 'Barlow Condensed', fontWeight: 700, fontSize: 17, textTransform: 'uppercase' },
  meta: { fontSize: 8.5, color: MUTED, marginTop: 1 },
  right: { alignItems: 'flex-end', justifyContent: 'flex-end' },
  pageNo: { fontFamily: 'Barlow Condensed', fontWeight: 700, fontSize: 11 },
  head: { flexDirection: 'row', alignItems: 'center', height: 18, borderBottomWidth: 1, borderColor: INK },
  th: { fontFamily: 'Barlow Condensed', fontWeight: 700, fontSize: 9.5, textTransform: 'uppercase', letterSpacing: 0.6 },
  row: { flexDirection: 'row', alignItems: 'center', height: 24, borderBottomWidth: 0.5, borderColor: LINE },
  num: { fontFamily: 'Barlow Condensed', fontWeight: 700, fontSize: 12, textAlign: 'center' },
  name: { fontWeight: 600 },
  box: { height: 16, marginHorizontal: 4, borderWidth: 0.8, borderColor: INK },
  footer: { position: 'absolute', left: 28, right: 28, bottom: 20, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', fontSize: 8, color: MUTED },
  signature: { width: 190, borderTopWidth: 0.8, borderColor: INK, paddingTop: 3, textAlign: 'center', color: INK },
});

export interface FinalistaRow {
  ordem: number;
  numero: number;
  cabeceiro: string;
  pezeiro: string;
  media: string;
}

export interface FinalistasDocumentProps {
  title: string;
  details: string[];
  cutLabel: string;
  rows: FinalistaRow[];
  generatedAt: string;
}

const PER_PAGE = 28;

/** Finalistas na ordem de entrada da final (pior → melhor média), com campos para tempo e resultado. */
export function FinalistasDocument({ title, details, cutLabel, rows, generatedAt }: FinalistasDocumentProps) {
  const pages = Array.from({ length: Math.max(1, Math.ceil(rows.length / PER_PAGE)) }, (_, i) => rows.slice(i * PER_PAGE, (i + 1) * PER_PAGE));
  return (
    <Document title={`Finalistas — ${title}`} author="Arena Pro">
      {pages.map((items, index) => (
        <Page key={index} size="A4" orientation="portrait" style={s.page}>
          <View style={s.header}>
            <View>
              <Text style={s.label}>Final · finalistas</Text>
              <Text style={s.title}>{title}</Text>
              {details.length > 0 && <Text style={s.meta}>{details.join(' · ')}</Text>}
              <Text style={s.meta}>1 boi por dupla · resultado = (média + tempo da final) ÷ 2 · {cutLabel}</Text>
            </View>
            <View style={s.right}>
              <Text style={s.meta}>{rows.length} duplas</Text>
              <Text style={s.pageNo}>Página {index + 1} de {pages.length}</Text>
            </View>
          </View>
          <View style={s.head} fixed>
            <Text style={[s.th, { width: 34, textAlign: 'center' }]}>Ordem</Text>
            <Text style={[s.th, { width: 30, textAlign: 'center' }]}>Nº</Text>
            <Text style={[s.th, { flex: 1, paddingLeft: 4 }]}>Cabeceiro</Text>
            <Text style={[s.th, { flex: 1, paddingLeft: 4 }]}>Pezeiro</Text>
            <Text style={[s.th, { width: 52, textAlign: 'center' }]}>Média</Text>
            <Text style={[s.th, { width: 60, textAlign: 'center' }]}>Tempo</Text>
            <Text style={[s.th, { width: 64, textAlign: 'center' }]}>Resultado</Text>
          </View>
          {items.map((row) => (
            <View key={row.numero} style={[s.row, row.ordem % 2 === 0 ? { backgroundColor: ZEBRA } : {}]} wrap={false}>
              <Text style={[s.num, { width: 34 }]}>{row.ordem}º</Text>
              <Text style={{ width: 30, textAlign: 'center' }}>{row.numero}</Text>
              <Text style={[s.name, { flex: 1, paddingLeft: 4 }]}>{row.cabeceiro}</Text>
              <Text style={[s.name, { flex: 1, paddingLeft: 4 }]}>{row.pezeiro}</Text>
              <Text style={{ width: 52, textAlign: 'center' }}>{row.media}</Text>
              <View style={{ width: 60 }}><View style={s.box} /></View>
              <View style={{ width: 64 }}><View style={s.box} /></View>
            </View>
          ))}
          <View style={s.footer} fixed>
            <Text>Arena Pro · gerado em {generatedAt}</Text>
            <Text style={s.signature}>Assinatura do juiz</Text>
          </View>
        </Page>
      ))}
    </Document>
  );
}

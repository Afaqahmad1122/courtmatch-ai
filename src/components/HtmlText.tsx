import React, { useMemo } from 'react';
import { Linking, StyleSheet, Text, TextStyle, View } from 'react-native';
import { myColors } from '../constants/theme';
import { normalize } from '../utils/responsive';

// Renders the rich-text HTML produced by the admin waiver editor (bold,
// italic, underline, strike, color/highlight spans, links, lists,
// blockquotes, headings, hr) using plain RN Text/View — no WebView or
// html-rendering dependency needed for this limited, trusted (admin-authored)
// tag set.

type HtmlNode = { tag: string; attrs: Record<string, string>; children: (HtmlNode | string)[] };

const SELF_CLOSING = new Set(['br', 'hr', 'img']);

const decodeEntities = (text: string) =>
  text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");

const parseAttrs = (attrStr: string): Record<string, string> => {
  const attrs: Record<string, string> = {};
  const re = /([a-zA-Z-]+)\s*=\s*"([^"]*)"/g;
  let m;
  while ((m = re.exec(attrStr))) {
    attrs[m[1].toLowerCase()] = m[2];
  }
  return attrs;
};

const parseHtml = (html: string): HtmlNode => {
  const root: HtmlNode = { tag: 'root', attrs: {}, children: [] };
  const stack: HtmlNode[] = [root];
  const tokenRe = /<\/?([a-zA-Z0-9]+)([^>]*)>|([^<]+)/g;
  let match: RegExpExecArray | null;
  while ((match = tokenRe.exec(html))) {
    const [full, tagName, attrStr, text] = match;
    if (text !== undefined) {
      const decoded = decodeEntities(text);
      if (decoded) stack[stack.length - 1].children.push(decoded);
      continue;
    }
    const tag = tagName.toLowerCase();
    if (full.startsWith('</')) {
      for (let i = stack.length - 1; i > 0; i--) {
        if (stack[i].tag === tag) {
          stack.length = i;
          break;
        }
      }
      continue;
    }
    const node: HtmlNode = { tag, attrs: parseAttrs(attrStr ?? ''), children: [] };
    stack[stack.length - 1].children.push(node);
    if (!SELF_CLOSING.has(tag) && !attrStr?.trim().endsWith('/')) {
      stack.push(node);
    }
  }
  return root;
};

const extractStyleProp = (style: string | undefined, prop: string): string | undefined => {
  if (!style) return undefined;
  const re = new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*([^;]+)`, 'i');
  const m = re.exec(style);
  return m ? m[1].trim() : undefined;
};

const renderInline = (
  nodes: (HtmlNode | string)[],
  keyPrefix: string,
): React.ReactNode[] =>
  nodes.map((n, i) => {
    const key = `${keyPrefix}-${i}`;
    if (typeof n === 'string') return n;
    const children = () => renderInline(n.children, key);
    switch (n.tag) {
      case 'br':
        return '\n';
      case 'b':
      case 'strong':
        return (
          <Text key={key} style={htmlStyles.bold}>
            {children()}
          </Text>
        );
      case 'i':
      case 'em':
        return (
          <Text key={key} style={htmlStyles.italic}>
            {children()}
          </Text>
        );
      case 'u':
        return (
          <Text key={key} style={htmlStyles.underline}>
            {children()}
          </Text>
        );
      case 's':
      case 'strike':
      case 'del':
        return (
          <Text key={key} style={htmlStyles.strike}>
            {children()}
          </Text>
        );
      case 'code':
        return (
          <Text key={key} style={htmlStyles.code}>
            {children()}
          </Text>
        );
      case 'a': {
        const href = n.attrs.href;
        return (
          <Text
            key={key}
            style={htmlStyles.link}
            onPress={href ? () => Linking.openURL(href) : undefined}>
            {children()}
          </Text>
        );
      }
      case 'span':
      case 'font':
      case 'mark': {
        const color = extractStyleProp(n.attrs.style, 'color') || n.attrs.color;
        const backgroundColor = extractStyleProp(n.attrs.style, 'background-color');
        const fontWeight = extractStyleProp(n.attrs.style, 'font-weight');
        const style: TextStyle = {};
        if (color) style.color = color;
        if (backgroundColor) style.backgroundColor = backgroundColor;
        if (fontWeight) style.fontWeight = fontWeight as TextStyle['fontWeight'];
        return (
          <Text key={key} style={style}>
            {children()}
          </Text>
        );
      }
      default:
        return children();
    }
  });

const renderBlocks = (
  nodes: (HtmlNode | string)[],
  baseStyle: TextStyle | TextStyle[] | undefined,
  keyPrefix: string,
): React.ReactNode[] => {
  const blocks: React.ReactNode[] = [];
  nodes.forEach((n, i) => {
    const key = `${keyPrefix}-${i}`;
    if (typeof n === 'string') {
      if (n.trim()) blocks.push(<Text key={key} style={baseStyle}>{n}</Text>);
      return;
    }
    switch (n.tag) {
      case 'h1':
      case 'h2':
      case 'h3':
      case 'h4':
      case 'h5':
      case 'h6':
        blocks.push(
          <Text key={key} style={[baseStyle, htmlStyles.bold, htmlStyles.block]}>
            {renderInline(n.children, key)}
          </Text>,
        );
        break;
      case 'p':
      case 'div':
        blocks.push(
          <Text key={key} style={[baseStyle, htmlStyles.block]}>
            {renderInline(n.children, key)}
          </Text>,
        );
        break;
      case 'ul':
      case 'ol': {
        let itemIndex = 0;
        n.children.forEach((li, j) => {
          if (typeof li === 'string' || li.tag !== 'li') return;
          itemIndex += 1;
          const bullet = n.tag === 'ol' ? `${itemIndex}.` : '•';
          blocks.push(
            <View key={`${key}-${j}`} style={htmlStyles.listItemRow}>
              <Text style={[baseStyle, htmlStyles.listBullet]}>{bullet}</Text>
              <Text style={[baseStyle, htmlStyles.listItemText]}>
                {renderInline(li.children, `${key}-${j}`)}
              </Text>
            </View>,
          );
        });
        break;
      }
      case 'blockquote':
        blocks.push(
          <View key={key} style={htmlStyles.blockquote}>
            <Text style={[baseStyle, htmlStyles.italic]}>{renderInline(n.children, key)}</Text>
          </View>,
        );
        break;
      case 'hr':
        blocks.push(<View key={key} style={htmlStyles.hr} />);
        break;
      default:
        blocks.push(...renderBlocks(n.children, baseStyle, key));
    }
  });
  return blocks;
};

type Props = {
  html?: string | null;
  style?: TextStyle | TextStyle[];
};

const HtmlText: React.FC<Props> = ({ html, style }) => {
  const root = useMemo(() => parseHtml(html ?? ''), [html]);
  if (!html) return null;
  return <View>{renderBlocks(root.children, style, 'html')}</View>;
};

export default HtmlText;

const htmlStyles = StyleSheet.create({
  block: {
    marginBottom: normalize(8),
  },
  bold: {
    fontWeight: 'bold',
  },
  italic: {
    fontStyle: 'italic',
  },
  underline: {
    textDecorationLine: 'underline',
  },
  strike: {
    textDecorationLine: 'line-through',
  },
  code: {
    fontFamily: 'Courier',
  },
  link: {
    color: myColors.primary,
    textDecorationLine: 'underline',
  },
  listItemRow: {
    flexDirection: 'row',
    gap: normalize(6),
    marginBottom: normalize(4),
  },
  listBullet: {
    width: normalize(16),
  },
  listItemText: {
    flex: 1,
  },
  blockquote: {
    borderLeftWidth: normalize(3),
    borderLeftColor: myColors.neutral90,
    paddingLeft: normalize(10),
    marginBottom: normalize(8),
  },
  hr: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: myColors.neutral90,
    marginVertical: normalize(8),
  },
});

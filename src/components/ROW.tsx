import React from 'react';

import {Text, View, StyleSheet} from 'react-native';
interface RowType {
  row?: boolean;
  rowr?: boolean;
  wrap?: boolean;
  flex?: number | boolean;
  children?: Element[] | any;
  aligncenter?: boolean;
  justifycenter?: boolean;
  justifybetween?: boolean;
  justifyevenly?: boolean;
  alignstart?: boolean;
  alingend?: boolean;
  justifyend?: boolean;
  justifystart?: boolean;
  pr?: number;
  p?: number;
  m?: number;
  pl?: number;
  pt?: number;
  ph?: number;
  pv?: number;
  pb?: number;
  mr?: number;
  ml?: number;
  mt?: number;
  bc?: string;
  mh?: number;
  mv?: number;
  mb?: number;
  bg?: string;
  bw?: number;
  w?: number | string;
  h?: number | string;
  br?: number;
  bbr?: number;
  bbl?: number;
  btr?: number;
  btl?: number;
  shadow?: string;
  bottom?: number;
  top?: number;
  left?: number;
  right?: number;
  bs?: string;
  style?: any;
  justifyAround?: boolean;
  alignSelf?: boolean;
  pointerEvents?: any;
}
const ROW = (
  {
    row,
    rowr,
    wrap,
    flex,
    children,
    aligncenter,
    justifycenter,
    justifyevenly,
    justifybetween,
    alignstart,
    alingend,
    justifyend,
    justifystart,
    pr,
    p,
    m,
    pl,
    pt,
    ph,
    pv,
    pb,
    mr,
    ml,
    mt,
    bc,
    mh,
    mv,
    mb,
    bg,
    bw,
    w,
    h,
    br,
    bbr,
    bbl,
    btr,
    btl,
    shadow,
    bottom,
    top,
    left,
    right,
    bs,
    style,
    justifyAround,
    alignSelf,
    pointerEvents,
    onLayout,
  }: RowType,
  ...props
) => {
  return (
    <View
      pointerEvents={pointerEvents}
      {...props}
      onLayout={onLayout}
      style={[
        row && {flexDirection: 'row'},
        rowr && {flexDirection: 'row-reverse'},
        bg && {backgroundColor: bg},
        flex ? (flex > 1 ? {flex: flex} : {flex: 1}) : null,
        w && {width: typeof w == 'string' ? w : w},
        br && {borderRadius: br},
        bbr && {borderBottomRightRadius: bbr},
        bbl && {borderBottomLeftRadius: bbl},
        btl && {borderTopLeftRadius: btl},
        btr && {borderTopRightRadius: btr},
        h && {height: typeof h == 'string' ? h : h},
        p && {padding: p},
        pr && {paddingRight: typeof pr == 'string' ? pr : pr},
        pl && {paddingLeft: typeof pl == 'string' ? pl : pl},
        pt && {paddingTop: pt},
        pb && {paddingBottom: pb},
        ph && {paddingHorizontal: ph},
        pv && {paddingVertical: pv},
        m && {margin: m},
        mr && {marginRight: typeof mr == 'string' ? mr : mr},
        bw && {borderWidth: bw},
        bs && {borderStyle: 'solid'},
        ml && {marginLeft: typeof ml == 'string' ? ml : ml},
        mt && {marginTop: mt},
        mb && {marginBottom: mb},
        mh && {marginHorizontal: mh},
        mv && {marginVertical: mv},
        bw && {borderWidth: bw},
        bc && {borderColor: bc},
        left && {left: left},
        right && {right: right},
        top && {top: top},
        bottom && {bottom: bottom},
        wrap && {flexWrap: 'wrap'},
        aligncenter && {alignItems: 'center'},
        alignstart && {alignItems: 'flex-start'},
        alingend && {alignItems: 'flex-end'},
        justifycenter && {justifyContent: 'center'},
        justifystart && {justifyContent: 'flex-start'},
        justifyend && {justifyContent: 'flex-end'},
        justifybetween && {justifyContent: 'space-between'},
        justifyAround && {justifyContent: 'space-around'},
        justifyevenly && {justifyContent: 'space-evenly'},
        alignSelf && {justifyContent: alignSelf},
        shadow && {
          shadow: {
            shadowOffset: {width: 0, height: 0},
            shadowColor: 'black',
            shadowOpacity: 1,
            elevation: 12,
          },
          shadowOffset: {width: 0, height: 0},
          shadowColor: 'black',
          shadowOpacity: 1,
          elevation: 5,
        },
        style,
      ]}>
      {children}
    </View>
  );
};

export default ROW;

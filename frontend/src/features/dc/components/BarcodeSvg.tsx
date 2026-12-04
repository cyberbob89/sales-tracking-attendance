import React, { useEffect, useRef } from 'react';
import JsBarcode from 'jsbarcode';

interface BarcodeSvgProps {
  value: string;
  height?: number;
  width?: number;
  displayValue?: boolean;
  className?: string;
}

export const BarcodeSvg: React.FC<BarcodeSvgProps> = ({
  value,
  height = 48,
  width = 1.6,
  displayValue = true,
  className = ''
}) => {
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (svgRef.current && value) {
      try {
        JsBarcode(svgRef.current, value, {
          format: 'CODE128',
          width,
          height,
          displayValue,
          fontSize: 12,
          margin: 6,
          background: '#ffffff',
          lineColor: '#0f172a'
        });
      } catch (err) {
        console.warn('Barcode render error:', err);
      }
    }
  }, [value, height, width, displayValue]);

  return <svg ref={svgRef} className={className} />;
};

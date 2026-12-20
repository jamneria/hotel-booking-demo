import React, { useMemo } from 'react';
import { View, StyleSheet, Text, Dimensions } from 'react-native';
import Svg, {
  Rect,
  Text as SvgText,
  G,
  Line,
  Defs,
  Pattern,
} from 'react-native-svg';
import { Booking, Office } from '@/lib/types';
import { COLORS, OFFICE_TYPE_LABELS } from '@/lib/constants';

const VIEWBOX_W = 500;
const VIEWBOX_H = 380;

interface FloorPlanProps {
  offices: Office[];
  bookings: Booking[];
  userId?: string;
  selectedOfficeId?: string | null;
  onSelectOffice: (office: Office) => void;
}

function getOfficeColor(
  office: Office,
  bookings: Booking[],
  userId: string | undefined,
  selectedId: string | null | undefined,
): string {
  if (selectedId === office.id) return COLORS.selected;
  const booking = bookings.find((b) => b.office_id === office.id);
  if (!booking) return COLORS.available;
  if (booking.user_id === userId) return COLORS.myBooking;
  return COLORS.booked;
}

function getLabelColor(
  office: Office,
  bookings: Booking[],
  userId: string | undefined,
  selectedId: string | null | undefined,
): string {
  const bg = getOfficeColor(office, bookings, userId, selectedId);
  return bg === COLORS.structuralFill ? COLORS.textPrimary : '#FFFFFF';
}

interface OfficeRectProps {
  office: Office;
  fillColor: string;
  onPress: () => void;
  scaleFactor: number;
}

function OfficeRect({ office, fillColor, onPress }: OfficeRectProps) {
  const label = office.name.length > 10 ? office.name.substring(0, 9) + '…' : office.name;
  const typeLabel = OFFICE_TYPE_LABELS[office.type].split(' ')[0];
  const textColor = '#FFFFFF';
  const cx = office.x + office.width / 2;
  const cy = office.y + office.height / 2;

  return (
    <G onPress={onPress}>
      <Rect
        x={office.x}
        y={office.y}
        width={office.width}
        height={office.height}
        rx={6}
        ry={6}
        fill={fillColor}
        stroke="#FFFFFF"
        strokeWidth={2}
      />
      <SvgText
        x={cx}
        y={cy - 6}
        textAnchor="middle"
        fill={textColor}
        fontSize={10}
        fontWeight="700"
      >
        {label}
      </SvgText>
      <SvgText
        x={cx}
        y={cy + 10}
        textAnchor="middle"
        fill={textColor}
        fontSize={8}
        opacity={0.85}
      >
        {typeLabel}
      </SvgText>
    </G>
  );
}

export default function FloorPlanSVG({
  offices,
  bookings,
  userId,
  selectedOfficeId,
  onSelectOffice,
}: FloorPlanProps) {
  const { width: screenWidth } = Dimensions.get('window');
  const svgWidth = screenWidth - 32;
  const svgHeight = (svgWidth / VIEWBOX_W) * VIEWBOX_H;

  const availableCount = useMemo(
    () => offices.filter((o) => !bookings.find((b) => b.office_id === o.id)).length,
    [offices, bookings],
  );

  return (
    <View style={styles.container}>
      <Svg
        width={svgWidth}
        height={svgHeight}
        viewBox={`0 0 ${VIEWBOX_W} ${VIEWBOX_H}`}
      >
        {/* Floor background */}
        <Rect x={0} y={0} width={VIEWBOX_W} height={VIEWBOX_H} fill="#F8FAFC" rx={0} />

        {/* Structural walls / zones */}
        <Rect x={8} y={8} width={VIEWBOX_W - 16} height={VIEWBOX_H - 16} fill="none" stroke={COLORS.wall} strokeWidth={3} rx={4} />

        {/* Zone labels */}
        <SvgText x={155} y={7} textAnchor="middle" fill={COLORS.textMuted} fontSize={8} fontWeight="600">HOT DESKS</SvgText>
        <SvgText x={392} y={7} textAnchor="middle" fill={COLORS.textMuted} fontSize={8} fontWeight="600">PRIVATE OFFICES</SvgText>
        <SvgText x={115} y={198} textAnchor="middle" fill={COLORS.textMuted} fontSize={8} fontWeight="600">MEETING ROOMS</SvgText>
        <SvgText x={392} y={198} textAnchor="middle" fill={COLORS.textMuted} fontSize={8} fontWeight="600">PHONE BOOTHS</SvgText>

        {/* Divider lines */}
        <Line x1={320} y1={10} x2={320} y2={VIEWBOX_H - 10} stroke={COLORS.wall} strokeWidth={1.5} strokeDasharray="6,4" />
        <Line x1={10} y1={190} x2={VIEWBOX_W - 10} y2={190} stroke={COLORS.wall} strokeWidth={1.5} strokeDasharray="6,4" />

        {/* Office rectangles */}
        {offices.map((office) => (
          <OfficeRect
            key={office.id}
            office={office}
            fillColor={getOfficeColor(office, bookings, userId, selectedOfficeId)}
            onPress={() => onSelectOffice(office)}
            scaleFactor={svgWidth / VIEWBOX_W}
          />
        ))}
      </Svg>

      {/* Legend */}
      <View style={styles.legend}>
        <LegendItem color={COLORS.available} label={`Available (${availableCount})`} />
        <LegendItem color={COLORS.booked} label="Booked" />
        <LegendItem color={COLORS.myBooking} label="My booking" />
        <LegendItem color={COLORS.selected} label="Selected" />
      </View>
    </View>
  );
}

function LegendItem({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <Text style={styles.legendText}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
  },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 12,
    marginTop: 12,
    paddingHorizontal: 16,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendText: {
    fontSize: 11,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
});

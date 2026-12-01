import { useMemo } from 'react';
import { avatarColor } from '../../../src/app/utils/avatar-color';
import { SnapshotModel, type SnapshotDialogData } from '../models/SnapshotModel';
import { Action } from './ui';
/** Retained exports for the two currently unmounted Angular components; no new routes. */
export function AvatarChip({
  displayName,
}: {
  displayName: string | null;
  userId?: string | null;
}) {
  return (
    <div className="avatar-chip" style={{ backgroundColor: avatarColor(displayName) }}>
      {displayName}
    </div>
  );
}
export function Snapshot({ data, onClose }: { data: SnapshotDialogData; onClose: () => void }) {
  const model = useMemo(() => new SnapshotModel(data), [data]);
  return (
    <div className="legacy-snapshot">
      <div className="wrap">
        <div className="list">
          {data.matches.map((match) => (
            <div className="row" key={match.matchNo}>
              <div className="left">
                <div className="no">#{match.matchNo}</div>
                <div className="teams">
                  <span className="home">{match.home}</span>
                  <span className="vs">–</span>
                  <span className="away">{match.away}</span>
                </div>
              </div>
              <div className={`mini-1x2 ${model.isLockedMatch(match.matchNo) ? 'locked' : ''}`}>
                {(['1', 'X', '2'] as const).map((sign) => (
                  <div
                    key={sign}
                    className={`cell ${model.isMine(match.matchNo, sign) ? 'mine' : ''} ${!model.isMine(match.matchNo, sign) && model.isTakenByOther(match.matchNo, sign) ? 'other' : ''}`}
                    style={{
                      background: model.otherBg(match.matchNo, sign) ?? undefined,
                      borderColor: model.otherBorder(match.matchNo, sign) ?? undefined,
                    }}
                  >
                    {sign}
                  </div>
                ))}
              </div>
            </div>
          ))}
          <hr />
        </div>
        <Action className="close-button" onClick={onClose}>
          Stäng
        </Action>
      </div>
    </div>
  );
}

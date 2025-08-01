import React, { useEffect, useRef } from 'react';
import { LogEntry } from '../types';

interface ActivityLogProps {
	logs: LogEntry[];
	onClearLogs: () => void;
}

export const ActivityLog: React.FC<ActivityLogProps> = ({ logs, onClearLogs }) => {
	const logContainerRef = useRef<HTMLDivElement>(null);

	// Auto-scroll to bottom when new logs are added
	useEffect(() => {
		if (logContainerRef.current) {
			logContainerRef.current.scrollTop = logContainerRef.current.scrollHeight;
		}
	}, [logs]);

	return (
		<div className='card log-section'>
			<h2>📝 Activity Log</h2>

			<div ref={logContainerRef} className='log-container'>
				{logs.map((log, index) => (
					<div key={index} className={`log-entry ${log.type}`}>
						[{log.timestamp}] {log.message}
					</div>
				))}
				{logs.length === 0 && <div className='log-entry info'>[--:--:--] Application initialized</div>}
			</div>

			<button className='btn btn-secondary' onClick={onClearLogs}>
				Clear Log
			</button>
		</div>
	);
};

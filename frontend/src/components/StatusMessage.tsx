import React from 'react';

interface StatusMessageProps {
	type: 'success' | 'error' | 'info' | 'warning';
	message: string;
}

export const StatusMessage: React.FC<StatusMessageProps> = ({ type, message }) => {
	return <div className={`status-message ${type} show`}>{message}</div>;
};

import { HeaderMenu } from '@/components/common/header-menu';
import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';

describe('HeaderMenu', () => {
    const setup = () => {
        const onHistory = jest.fn();
        const onExport = jest.fn();
        render(
            <HeaderMenu
                items={[
                    { key: 'export', label: 'Export as PDF or Excel', icon: 'share-outline', onPress: onExport },
                    { key: 'history', label: 'History', icon: 'time-outline', onPress: onHistory },
                ]}
            />,
        );
        return { onHistory, onExport };
    };

    it('shows only the button until it is tapped', () => {
        setup();
        expect(screen.getByLabelText('More options')).toBeTruthy();
        expect(screen.queryByText('History')).toBeNull();
    });

    it('opens the actions and runs the chosen one, then closes', () => {
        const { onHistory, onExport } = setup();
        // measureInWindow does not exist in the test renderer; give it a position.
        jest.spyOn(require('react-native').View.prototype, 'measureInWindow' as never).mockImplementation(
            ((cb: (x: number, y: number, w: number, h: number) => void) => cb(300, 20, 44, 44)) as never,
        );
        fireEvent.press(screen.getByLabelText('More options'));
        expect(screen.getByText('Export as PDF or Excel')).toBeTruthy();

        fireEvent.press(screen.getByLabelText('History'));
        expect(onHistory).toHaveBeenCalledTimes(1);
        expect(onExport).not.toHaveBeenCalled();
        expect(screen.queryByText('Export as PDF or Excel')).toBeNull();
    });
});

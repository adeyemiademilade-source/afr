import type { ImgHTMLAttributes } from 'react';
import Logo from '../../assets/img/logo-dash.png';

export default function AppLogoIcon(props: ImgHTMLAttributes<HTMLImageElement>) {
    return (
        <img {...props} src={Logo} alt="Logo" />
    );
}

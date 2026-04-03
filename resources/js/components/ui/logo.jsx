import Light from '../../../../public/build/assets/img/afritex-1.png';
import Dark from '../../../../public/build/assets/img/afritex-2.png';

const Logo = () => {

    const colorScheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    const logoSrc = colorScheme === 'dark' ? Dark : Light;

    return (
        <img src={logoSrc} alt="Afritex Logo" className="h-14 w-auto" />
    );
}

export default Logo;
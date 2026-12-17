import { useParams } from 'react-router-dom';
import HyvePage from '../../HyvePage';
import { UserAddressConfig } from './UserAddressConfig';

const UserAddresssPage = () => {
    const { id } = useParams();

    return (
        <HyvePage
            config={UserAddressConfig(id)}
        />
    );
};

export default UserAddresssPage;